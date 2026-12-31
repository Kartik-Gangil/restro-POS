import type {
  DeliveryPartner,
  DeliveryPartnerStatus,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const findDeliveryPartnerById = (
  id: string,
): Promise<DeliveryPartner | null> =>
  prisma.deliveryPartner.findFirst({ where: { id, deletedAt: null } });

export const findDeliveryPartnerByPhone = (
  phone: string,
): Promise<DeliveryPartner | null> =>
  prisma.deliveryPartner.findFirst({ where: { phone, deletedAt: null } });

export const updateDeliveryPartnerStatus = (
  id: string,
  status: DeliveryPartnerStatus,
): Promise<DeliveryPartner> =>
  prisma.deliveryPartner.update({
    where: { id },
    data: { status },
  });

export const updateDeliveryPartnerLocation = (
  id: string,
  latitude: number,
  longitude: number,
): Promise<DeliveryPartner> =>
  prisma.deliveryPartner.update({
    where: { id },
    data: {
      lastLatitude: latitude,
      lastLongitude: longitude,
      lastLocationAt: new Date(),
    },
  });
