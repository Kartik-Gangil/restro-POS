import type { DeliveryStatus, OrderDelivery } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export interface DeliveryCheckpointRow {
  readonly id: string;
  readonly deliveryPartnerId: string | null;
  readonly status: DeliveryStatus;
  readonly deliveryPartner: {
    readonly lastLocationAt: Date | null;
  } | null;
}

export const findDeliveryForCheckpoint = (
  deliveryId: string,
): Promise<DeliveryCheckpointRow | null> =>
  prisma.orderDelivery.findUnique({
    where: { id: deliveryId },
    select: {
      id: true,
      deliveryPartnerId: true,
      status: true,
      deliveryPartner: {
        select: { lastLocationAt: true },
      },
    },
  });

export const persistDeliveryCheckpoint = (input: {
  readonly deliveryId: string;
  readonly riderId: string;
  readonly lat: number;
  readonly lng: number;
  readonly recordedAt: Date;
  readonly updatePartnerLocation: boolean;
  readonly note?: string;
}): Promise<void> =>
  prisma.$transaction(async (tx) => {
    if (input.updatePartnerLocation) {
      await tx.deliveryPartner.update({
        where: { id: input.riderId },
        data: {
          lastLatitude: input.lat,
          lastLongitude: input.lng,
          lastLocationAt: input.recordedAt,
        },
      });
    }

    await tx.deliveryEvent.create({
      data: {
        orderDeliveryId: input.deliveryId,
        actorKind: "worker",
        actorId: input.riderId,
        latitude: input.lat,
        longitude: input.lng,
        note: input.note ?? "GPS checkpoint flush",
      },
    });
  });

export const findDeliveryForOtpFallback = (
  deliveryId: string,
): Promise<
  Pick<
    OrderDelivery,
    "id" | "deliveryPartnerId" | "status" | "deliveryOtpHash" | "deliveryOtpSentAt"
  > | null
> =>
  prisma.orderDelivery.findUnique({
    where: { id: deliveryId },
    select: {
      id: true,
      deliveryPartnerId: true,
      status: true,
      deliveryOtpHash: true,
      deliveryOtpSentAt: true,
    },
  });

export const completeDeliveryAtomically = (input: {
  readonly deliveryId: string;
  readonly riderId: string;
  readonly lat?: number;
  readonly lng?: number;
  readonly note?: string;
}): Promise<OrderDelivery | null> =>
  prisma.$transaction(async (tx) => {
    const now = new Date();
    const res = await tx.orderDelivery.updateMany({
      where: {
        id: input.deliveryId,
        deliveryPartnerId: input.riderId,
        status: "OUT_FOR_DELIVERY",
      },
      data: {
        status: "DELIVERED",
        deliveredAt: now,
      },
    });

    if (res.count === 0) {
      return null;
    }

    await tx.deliveryEvent.create({
      data: {
        orderDeliveryId: input.deliveryId,
        status: "DELIVERED",
        actorKind: "rider",
        actorId: input.riderId,
        latitude: input.lat ?? null,
        longitude: input.lng ?? null,
        note: input.note ?? "Verified handover OTP (worker fallback)",
      },
    });

    return tx.orderDelivery.findUnique({ where: { id: input.deliveryId } });
  });
