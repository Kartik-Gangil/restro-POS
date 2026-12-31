import type {
  DeliveryPartner,
  DeliveryPartnerStatus,
  OrderDelivery,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const listDeliveryPartnersByRestaurant = (
  restaurantId: string,
): Promise<DeliveryPartner[]> =>
  prisma.deliveryPartner.findMany({
    where: { restaurantId, deletedAt: null },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

export const findOwnedDeliveryPartner = (
  restaurantId: string,
  id: string,
): Promise<DeliveryPartner | null> =>
  prisma.deliveryPartner.findFirst({
    where: { id, restaurantId, deletedAt: null },
  });

export const findAnyDeliveryPartnerByPhone = (
  phone: string,
): Promise<DeliveryPartner | null> =>
  prisma.deliveryPartner.findUnique({ where: { phone } });

export const createDeliveryPartnerRecord = (data: {
  restaurantId: string;
  name: string;
  phone: string;
  vehicleType: string | null;
  vehicleNumber: string | null;
  isVerified: boolean;
}): Promise<DeliveryPartner> =>
  prisma.deliveryPartner.create({
    data: {
      restaurantId: data.restaurantId,
      name: data.name,
      phone: data.phone,
      vehicleType: data.vehicleType,
      vehicleNumber: data.vehicleNumber,
      isVerified: data.isVerified,
      isActive: true,
      status: "OFFLINE",
    },
  });

export const updateDeliveryPartnerRecord = (
  id: string,
  data: {
    name?: string;
    vehicleType?: string | null;
    vehicleNumber?: string | null;
    isVerified?: boolean;
    isActive?: boolean;
    status?: DeliveryPartnerStatus;
  },
): Promise<DeliveryPartner> =>
  prisma.deliveryPartner.update({
    where: { id },
    data,
  });

export type OrderDeliveryWithPartner = OrderDelivery & {
  deliveryPartner: Pick<
    DeliveryPartner,
    "id" | "name" | "phone" | "status" | "vehicleType" | "vehicleNumber"
  > | null;
};

export const findOrderDeliveryByOrderId = (
  restaurantId: string,
  orderId: string,
): Promise<OrderDeliveryWithPartner | null> =>
  prisma.orderDelivery.findFirst({
    where: { orderId, restaurantId },
    include: {
      deliveryPartner: {
        select: {
          id: true,
          name: true,
          phone: true,
          status: true,
          vehicleType: true,
          vehicleNumber: true,
        },
      },
    },
  });

export const upsertAssignOrderDelivery = async (data: {
  restaurantId: string;
  orderId: string;
  deliveryPartnerId: string;
  deliveryOtpHash: string | null;
  deliveryOtpSentAt?: Date | null;
  actorId: string;
}): Promise<OrderDeliveryWithPartner> =>
  prisma.$transaction(async (tx) => {
    const now = new Date();
    const otpSentAt = data.deliveryOtpSentAt ?? now;
    const delivery = await tx.orderDelivery.upsert({
      where: { orderId: data.orderId },
      create: {
        orderId: data.orderId,
        restaurantId: data.restaurantId,
        deliveryPartnerId: data.deliveryPartnerId,
        status: "ASSIGNED",
        assignedAt: now,
        ...(data.deliveryOtpHash
          ? {
              deliveryOtpHash: data.deliveryOtpHash,
              deliveryOtpSentAt: otpSentAt,
            }
          : {}),
      },
      update: {
        deliveryPartnerId: data.deliveryPartnerId,
        status: "ASSIGNED",
        assignedAt: now,
        ...(data.deliveryOtpHash
          ? {
              deliveryOtpHash: data.deliveryOtpHash,
              deliveryOtpSentAt: otpSentAt,
            }
          : {}),
      },
      include: {
        deliveryPartner: {
          select: {
            id: true,
            name: true,
            phone: true,
            status: true,
            vehicleType: true,
            vehicleNumber: true,
          },
        },
      },
    });

    await tx.deliveryEvent.create({
      data: {
        orderDeliveryId: delivery.id,
        status: "ASSIGNED",
        actorKind: "MANAGER",
        actorId: data.actorId,
        note: "Assigned rider from POS dashboard",
      },
    });

    return delivery;
  });

export const getRestaurantDeliverySettingsRow = (restaurantId: string) =>
  prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: {
      serviceDelivery: true,
      deliveryFeeFlat: true,
      minDeliveryOrder: true,
      deliveryRadiusKm: true,
    },
  });

export const updateRestaurantDeliverySettingsRow = (
  restaurantId: string,
  data: {
    serviceDelivery: boolean;
    deliveryFeeFlat: number | null;
    minDeliveryOrder: number | null;
    deliveryRadiusKm: number | null;
  },
) =>
  prisma.restaurant.update({
    where: { id: restaurantId },
    data,
    select: {
      serviceDelivery: true,
      deliveryFeeFlat: true,
      minDeliveryOrder: true,
      deliveryRadiusKm: true,
    },
  });
