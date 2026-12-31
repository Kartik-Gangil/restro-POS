import type {
  Payment,
  PaymentProvider,
  PaymentStatus,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const findPaymentByWebhookEventId = (
  webhookEventId: string,
): Promise<Payment | null> =>
  prisma.payment.findUnique({ where: { webhookEventId } });

export const findPaymentByProviderPaymentId = (
  providerPaymentId: string,
): Promise<Payment | null> =>
  prisma.payment.findUnique({ where: { providerPaymentId } });

export const findPaymentByProviderOrderId = (
  provider: PaymentProvider,
  providerOrderId: string,
): Promise<Payment | null> =>
  prisma.payment.findFirst({
    where: { provider, providerOrderId },
    orderBy: { createdAt: "desc" },
  });

export interface RecordWebhookPaymentUpdate {
  readonly id: string;
  readonly status: PaymentStatus;
  readonly providerPaymentId?: string | null;
  readonly providerSignature?: string | null;
  readonly webhookEventId: string;
  readonly paidAt?: Date | null;
}

export const updatePaymentFromWebhook = async (
  data: RecordWebhookPaymentUpdate,
): Promise<Payment> =>
  prisma.$transaction(async (tx) => {
    const updated = await tx.payment.update({
      where: { id: data.id },
      data: {
        status: data.status,
        webhookEventId: data.webhookEventId,
        ...(data.providerPaymentId !== undefined
          ? { providerPaymentId: data.providerPaymentId }
          : {}),
        ...(data.providerSignature !== undefined
          ? { providerSignature: data.providerSignature }
          : {}),
        ...(data.paidAt !== undefined ? { paidAt: data.paidAt } : {}),
      },
    });

    if (data.status === "CAPTURED") {
      await tx.orderItem.updateMany({
        where: { orderId: updated.orderId, state: "UNSENT" },
        data: { state: "FIRED", firedAt: new Date() },
      });
    }

    return updated;
  });
