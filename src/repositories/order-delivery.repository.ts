import type { DeliveryStatus, OrderDelivery } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const ACTIVE_DELIVERY_STATUSES: DeliveryStatus[] = [
  "ASSIGNED",
  "ACCEPTED",
  "PICKED_UP",
  "OUT_FOR_DELIVERY",
];

export const findOrderDeliveryByIdForRider = (
  id: string,
  deliveryPartnerId: string,
): Promise<OrderDelivery | null> =>
  prisma.orderDelivery.findFirst({
    where: { id, deliveryPartnerId },
    include: {
      order: {
        select: {
          id: true,
          orderNumber: true,
          grandTotal: true,
          deliveryFee: true,
          deliverySnapshot: true,
          status: true,
          customerName: true,
          customerPhone: true,
          note: true,
          restaurant: {
            select: {
              id: true,
              name: true,
              addressLine1: true,
              addressLine2: true,
              city: true,
              phone: true,
              latitude: true,
              longitude: true,
            },
          },
        },
      },
    },
  });

export const listOrderDeliveriesForRider = (
  deliveryPartnerId: string,
  scope: "active" | "completed",
): Promise<OrderDelivery[]> =>
  prisma.orderDelivery.findMany({
    where: {
      deliveryPartnerId,
      status:
        scope === "active"
          ? { in: ACTIVE_DELIVERY_STATUSES }
          : { in: ["DELIVERED", "FAILED", "CANCELLED"] },
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

export const countActiveDeliveriesForRider = (
  deliveryPartnerId: string,
): Promise<number> =>
  prisma.orderDelivery.count({
    where: {
      deliveryPartnerId,
      status: { in: ["PICKED_UP", "OUT_FOR_DELIVERY"] },
    },
  });

export const transitionOrderDelivery = (input: {
  id: string;
  status: DeliveryStatus;
  actorKind: "manager" | "staff" | "rider" | "system";
  actorId: string;
  timestampField?:
    | "assignedAt"
    | "acceptedAt"
    | "pickedUpAt"
    | "outForDeliveryAt"
    | "deliveredAt"
    | "failedAt";
  failureReason?: string | null;
  note?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}): Promise<OrderDelivery> =>
  prisma.$transaction(async (tx) => {
    const now = new Date();
    const updated = await tx.orderDelivery.update({
      where: { id: input.id },
      data: {
        status: input.status,
        ...(input.timestampField ? { [input.timestampField]: now } : {}),
        ...(input.failureReason !== undefined
          ? { failureReason: input.failureReason }
          : {}),
      },
    });
    await tx.deliveryEvent.create({
      data: {
        orderDeliveryId: input.id,
        status: input.status,
        actorKind: input.actorKind,
        actorId: input.actorId,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        note: input.note ?? null,
      },
    });
    return updated;
  });
