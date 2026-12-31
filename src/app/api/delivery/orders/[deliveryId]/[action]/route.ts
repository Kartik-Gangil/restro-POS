import type { NextRequest } from "next/server";

import { apiError, apiOk, HttpError } from "@/lib/http-error";
import { getMobileAuthOrNull } from "@/lib/mobile-auth-context";
import { verifyScrypt } from "@/lib/scrypt";
import { syncDeliveryOtpToWorker } from "@/lib/worker-sync";
import {
  deliveryActionBodySchema,
  deliveryActionSchema,
} from "@/lib/validators/delivery";
import {
  findOrderDeliveryByIdForRider,
  transitionOrderDelivery,
} from "@/repositories/order-delivery.repository";
import { resolveDeliveryTransition } from "@/services/delivery-lifecycle.service";

type Ctx = { params: Promise<{ deliveryId: string; action: string }> };

export const POST = async (req: NextRequest, ctx: Ctx): Promise<Response> => {
  const auth = await getMobileAuthOrNull(req);
  if (!auth) {
    return apiError(
      new HttpError(401, "UNAUTHORIZED", "Missing or invalid bearer token."),
    );
  }
  if (auth.kind !== "rider") {
    return apiError(new HttpError(403, "FORBIDDEN", "Expected rider token."));
  }
  try {
    const { deliveryId, action } = await ctx.params;
    const parsedAction = deliveryActionSchema.safeParse(action);
    if (!parsedAction.success) {
      return apiError(
        new HttpError(400, "INVALID_ACTION", "Unknown delivery action."),
      );
    }
    const body: unknown = await req.json().catch(() => ({}));
    const parsedBody = deliveryActionBodySchema.safeParse(body);
    if (!parsedBody.success) {
      return apiError(
        new HttpError(400, "INVALID_INPUT", "Validation failed."),
      );
    }

    const existing = await findOrderDeliveryByIdForRider(
      deliveryId,
      auth.subjectId,
    );
    if (!existing) {
      return apiError(new HttpError(404, "NOT_FOUND", "Delivery not found."));
    }

    const check = resolveDeliveryTransition(existing.status, parsedAction.data);
    if (!check.ok) {
      return apiError(new HttpError(409, "INVALID_TRANSITION", check.message));
    }

    if (parsedAction.data === "deliver" && existing.deliveryOtpHash) {
      const otp = parsedBody.data.otp ?? "";
      if (!otp || !verifyScrypt(otp, existing.deliveryOtpHash)) {
        return apiError(
          new HttpError(400, "INVALID_OTP", "Invalid delivery handover OTP."),
        );
      }
    }

    const updated = await transitionOrderDelivery({
      id: existing.id,
      status: check.rule.to,
      actorKind: "rider",
      actorId: auth.subjectId,
      timestampField: check.rule.timestampField,
      failureReason:
        parsedAction.data === "fail" ? (parsedBody.data.reason ?? null) : undefined,
      note: parsedBody.data.note ?? null,
      latitude: parsedBody.data.latitude ?? null,
      longitude: parsedBody.data.longitude ?? null,
    });

    if (
      parsedAction.data === "deliver" ||
      parsedAction.data === "fail"
    ) {
      await syncDeliveryOtpToWorker({
        deliveryId: existing.id,
        action: "clear",
      });
    }

    return apiOk({ delivery: updated });
  } catch (err) {
    return apiError(err);
  }
};
