import { createHmac, timingSafeEqual } from "node:crypto";

import type { PaymentProvider, PaymentStatus } from "@/generated/prisma/client";
import { HttpError } from "@/lib/http-error";
import {
  findPaymentByProviderOrderId,
  findPaymentByProviderPaymentId,
  findPaymentByWebhookEventId,
  updatePaymentFromWebhook,
} from "@/repositories/payment-webhook.repository";

const PROVIDER_MAP: Record<string, PaymentProvider> = {
  razorpay: "RAZORPAY",
  paytm: "PAYTM",
  phonepe: "PHONEPE",
  stripe: "STRIPE",
};

const resolveWebhookSecret = (provider: PaymentProvider): string => {
  const secret =
    provider === "RAZORPAY"
      ? process.env.RAZORPAY_WEBHOOK_SECRET ?? process.env.PAYMENT_WEBHOOK_SECRET
      : process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret) {
    throw new HttpError(
      500,
      "WEBHOOK_SECRET_NOT_CONFIGURED",
      "Payment webhook secret is not configured.",
    );
  }
  return secret;
};

const verifyHmacSha256 = (
  rawBody: string,
  signatureHeader: string,
  secret: string,
): boolean => {
  const expected = createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");
  const actual = signatureHeader.trim().toLowerCase();
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(actual, "utf8"),
  );
};

interface NormalizedWebhookEvent {
  readonly eventId: string;
  readonly status: PaymentStatus | null;
  readonly providerOrderId: string | null;
  readonly providerPaymentId: string | null;
}

const asRecord = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;

const asString = (v: unknown): string | null =>
  typeof v === "string" && v.trim().length > 0 ? v.trim() : null;

const parseWebhookPayload = (
  provider: PaymentProvider,
  body: unknown,
  fallbackEventId: string | null,
): NormalizedWebhookEvent => {
  const root = asRecord(body);
  if (!root) {
    throw new HttpError(400, "INVALID_PAYLOAD", "Invalid webhook payload.");
  }

  if (provider === "RAZORPAY") {
    const event = asString(root.event);
    const payload = asRecord(root.payload);
    const paymentWrapper = asRecord(payload?.payment);
    const entity = asRecord(paymentWrapper?.entity);
    const providerPaymentId = asString(entity?.id);
    const providerOrderId = asString(entity?.order_id);
    const eventId =
      fallbackEventId ??
      (event && providerPaymentId ? `${event}:${providerPaymentId}` : null);
    if (!eventId) {
      throw new HttpError(400, "MISSING_EVENT_ID", "Missing webhook event id.");
    }
    const status: PaymentStatus | null =
      event === "payment.captured"
        ? "CAPTURED"
        : event === "payment.authorized"
          ? "AUTHORIZED"
          : event === "payment.failed"
            ? "FAILED"
            : event === "refund.processed"
              ? "REFUNDED"
              : null;
    return { eventId, status, providerOrderId, providerPaymentId };
  }

  const eventId = asString(root.eventId) ?? fallbackEventId;
  if (!eventId) {
    throw new HttpError(400, "MISSING_EVENT_ID", "Missing webhook event id.");
  }
  const rawStatus = asString(root.status)?.toUpperCase();
  const status: PaymentStatus | null =
    rawStatus === "CAPTURED" ||
    rawStatus === "AUTHORIZED" ||
    rawStatus === "FAILED" ||
    rawStatus === "REFUNDED"
      ? rawStatus
      : null;
  return {
    eventId,
    status,
    providerOrderId: asString(root.providerOrderId),
    providerPaymentId: asString(root.providerPaymentId),
  };
};

export interface HandlePaymentWebhookInput {
  readonly providerSlug: string;
  readonly rawBody: string;
  readonly headers: Headers;
}

export interface HandlePaymentWebhookResult {
  readonly ok: true;
  readonly duplicate?: true;
  readonly ignored?: true;
  readonly paymentId?: string;
  readonly status?: PaymentStatus;
}

export const handlePaymentWebhook = async (
  input: HandlePaymentWebhookInput,
): Promise<HandlePaymentWebhookResult> => {
  const provider = PROVIDER_MAP[input.providerSlug.toLowerCase()];
  if (!provider) {
    throw new HttpError(404, "UNKNOWN_PROVIDER", "Unsupported payment provider.");
  }

  const signature =
    input.headers.get("x-razorpay-signature") ??
    input.headers.get("x-webhook-signature") ??
    "";
  if (!signature) {
    throw new HttpError(401, "MISSING_SIGNATURE", "Missing webhook signature.");
  }

  const secret = resolveWebhookSecret(provider);
  if (!verifyHmacSha256(input.rawBody, signature, secret)) {
    throw new HttpError(401, "INVALID_SIGNATURE", "Invalid webhook signature.");
  }

  let body: unknown;
  try {
    body = JSON.parse(input.rawBody);
  } catch {
    throw new HttpError(400, "INVALID_JSON", "Webhook body is not valid JSON.");
  }

  const headerEventId =
    input.headers.get("x-razorpay-event-id") ??
    input.headers.get("x-webhook-event-id");
  const event = parseWebhookPayload(provider, body, headerEventId);

  const alreadyProcessed = await findPaymentByWebhookEventId(event.eventId);
  if (alreadyProcessed) {
    return { ok: true, duplicate: true, paymentId: alreadyProcessed.id };
  }

  if (!event.status) {
    return { ok: true, ignored: true };
  }

  const payment =
    (event.providerPaymentId
      ? await findPaymentByProviderPaymentId(event.providerPaymentId)
      : null) ??
    (event.providerOrderId
      ? await findPaymentByProviderOrderId(provider, event.providerOrderId)
      : null);

  if (!payment) {
    return { ok: true, ignored: true };
  }

  const updated = await updatePaymentFromWebhook({
    id: payment.id,
    status: event.status,
    providerPaymentId: event.providerPaymentId ?? payment.providerPaymentId,
    providerSignature: signature,
    webhookEventId: event.eventId,
    paidAt: event.status === "CAPTURED" ? new Date() : payment.paidAt,
  });

  return { ok: true, paymentId: updated.id, status: updated.status };
};
