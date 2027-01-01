import type { DeliveryPartner, DeliveryPartnerStatus } from "@/generated/prisma/client";
import { deriveDeliveryOtp } from "@/lib/delivery-otp";
import { syncDeliveryOtpToWorker } from "@/lib/worker-sync";
import { hashScrypt } from "@/lib/scrypt";
import type {
  AssignDeliveryPartnerInput,
  CreateDeliveryPartnerInput,
  DeliverySettingsInput,
  UpdateDeliveryPartnerInput,
} from "@/lib/validators/delivery-admin";
import {
  createDeliveryPartnerRecord,
  findAnyDeliveryPartnerByPhone,
  findOrderDeliveryByOrderId,
  findOwnedDeliveryPartner,
  getRestaurantDeliverySettingsRow,
  listDeliveryPartnersByRestaurant,
  updateDeliveryPartnerRecord,
  updateRestaurantDeliverySettingsRow,
  upsertAssignOrderDelivery,
  type OrderDeliveryWithPartner,
} from "@/repositories/delivery-admin.repository";
import { findOrderOwnership } from "@/repositories/order.repository";

export interface DeliveryPartnerDTO {
  readonly id: string;
  readonly name: string;
  readonly phone: string;
  readonly vehicleType: string | null;
  readonly vehicleNumber: string | null;
  readonly status: DeliveryPartnerStatus;
  readonly isVerified: boolean;
  readonly isActive: boolean;
  readonly lastLocationAt: string | null;
  readonly createdAt: string;
}

export interface OrderDeliveryDTO {
  readonly id: string;
  readonly orderId: string;
  readonly status: string;
  readonly hasOtp: boolean;
  readonly assignedAt: string | null;
  readonly deliveryPartner: {
    readonly id: string;
    readonly name: string;
    readonly phone: string;
    readonly status: DeliveryPartnerStatus;
    readonly vehicleType: string | null;
    readonly vehicleNumber: string | null;
  } | null;
}

export interface DeliverySettingsDTO {
  readonly serviceDelivery: boolean;
  readonly deliveryFeeFlat: number | null;
  readonly minDeliveryOrder: number | null;
  readonly deliveryRadiusKm: number | null;
}

const mapPartner = (p: DeliveryPartner): DeliveryPartnerDTO => ({
  id: p.id,
  name: p.name,
  phone: p.phone,
  vehicleType: p.vehicleType,
  vehicleNumber: p.vehicleNumber,
  status: p.status,
  isVerified: p.isVerified,
  isActive: p.isActive,
  lastLocationAt: p.lastLocationAt ? p.lastLocationAt.toISOString() : null,
  createdAt: p.createdAt.toISOString(),
});

const mapDelivery = (d: OrderDeliveryWithPartner): OrderDeliveryDTO => ({
  id: d.id,
  orderId: d.orderId,
  status: d.status,
  hasOtp: Boolean(d.deliveryOtpHash),
  assignedAt: d.assignedAt ? d.assignedAt.toISOString() : null,
  deliveryPartner: d.deliveryPartner
    ? {
        id: d.deliveryPartner.id,
        name: d.deliveryPartner.name,
        phone: d.deliveryPartner.phone,
        status: d.deliveryPartner.status,
        vehicleType: d.deliveryPartner.vehicleType,
        vehicleNumber: d.deliveryPartner.vehicleNumber,
      }
    : null,
});

const numOrNull = (v: unknown): number | null =>
  v === null || v === undefined ? null : Number(v);

export const listDeliveryPartners = async (
  restaurantId: string,
): Promise<DeliveryPartnerDTO[]> => {
  const rows = await listDeliveryPartnersByRestaurant(restaurantId);
  return rows.map(mapPartner);
};

export const createDeliveryPartner = async (
  restaurantId: string,
  input: CreateDeliveryPartnerInput,
): Promise<DeliveryPartnerDTO> => {
  const existing = await findAnyDeliveryPartnerByPhone(input.phone);
  if (existing && !existing.deletedAt) {
    throw new Error("A delivery partner with this phone number already exists.");
  }
  const created = await createDeliveryPartnerRecord({
    restaurantId,
    name: input.name,
    phone: input.phone,
    vehicleType: input.vehicleType?.trim() || null,
    vehicleNumber: input.vehicleNumber?.trim() || null,
    isVerified: input.isVerified,
  });
  return mapPartner(created);
};

export const updateDeliveryPartner = async (
  restaurantId: string,
  input: UpdateDeliveryPartnerInput,
): Promise<DeliveryPartnerDTO> => {
  const existing = await findOwnedDeliveryPartner(restaurantId, input.id);
  if (!existing) {
    throw new Error("Delivery partner not found.");
  }
  const nextStatus =
    input.isActive === false ? "SUSPENDED" : input.status;
  const updated = await updateDeliveryPartnerRecord(existing.id, {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.vehicleType !== undefined
      ? { vehicleType: input.vehicleType }
      : {}),
    ...(input.vehicleNumber !== undefined
      ? { vehicleNumber: input.vehicleNumber }
      : {}),
    ...(input.isVerified !== undefined ? { isVerified: input.isVerified } : {}),
    ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    ...(nextStatus !== undefined ? { status: nextStatus } : {}),
  });
  return mapPartner(updated);
};

export const getOrderDelivery = async (
  restaurantId: string,
  orderId: string,
): Promise<OrderDeliveryDTO | null> => {
  const row = await findOrderDeliveryByOrderId(restaurantId, orderId);
  return row ? mapDelivery(row) : null;
};

export const assignDeliveryPartner = async (
  restaurantId: string,
  actorUserId: string,
  input: AssignDeliveryPartnerInput,
): Promise<{ delivery: OrderDeliveryDTO; plainOtp: string | null }> => {
  const order = await findOrderOwnership(input.orderId);
  if (!order || order.restaurantId !== restaurantId) {
    throw new Error("Order not found.");
  }
  const existingDelivery = await findOrderDeliveryByOrderId(
    restaurantId,
    input.orderId,
  );
  if (
    existingDelivery &&
    (existingDelivery.status === "DELIVERED" ||
      existingDelivery.status === "CANCELLED")
  ) {
    throw new Error("Cannot assign or reassign a rider after delivery is completed or cancelled.");
  }
  const partner = await findOwnedDeliveryPartner(
    restaurantId,
    input.deliveryPartnerId,
  );
  if (!partner || !partner.isActive || partner.status === "SUSPENDED") {
    throw new Error("Selected delivery partner is not active.");
  }

  const otpSentAt = input.generateOtp ? new Date() : null;
  const plainOtp = otpSentAt
    ? deriveDeliveryOtp(input.orderId, otpSentAt)
    : null;
  const deliveryOtpHash = plainOtp ? hashScrypt(plainOtp) : null;

  const updated = await upsertAssignOrderDelivery({
    restaurantId,
    orderId: input.orderId,
    deliveryPartnerId: partner.id,
    deliveryOtpHash,
    deliveryOtpSentAt: otpSentAt,
    actorId: actorUserId,
  });

  if (deliveryOtpHash) {
    await syncDeliveryOtpToWorker({
      deliveryId: updated.id,
      action: "set",
      otpHash: deliveryOtpHash,
    });
  } else {
    await syncDeliveryOtpToWorker({
      deliveryId: updated.id,
      action: "clear",
    });
  }

  return { delivery: mapDelivery(updated), plainOtp };
};

export const getDeliverySettings = async (
  restaurantId: string,
): Promise<DeliverySettingsDTO> => {
  const row = await getRestaurantDeliverySettingsRow(restaurantId);
  return {
    serviceDelivery: row?.serviceDelivery ?? false,
    deliveryFeeFlat: numOrNull(row?.deliveryFeeFlat),
    minDeliveryOrder: numOrNull(row?.minDeliveryOrder),
    deliveryRadiusKm: numOrNull(row?.deliveryRadiusKm),
  };
};

export const updateDeliverySettings = async (
  restaurantId: string,
  input: DeliverySettingsInput,
): Promise<DeliverySettingsDTO> => {
  const row = await updateRestaurantDeliverySettingsRow(restaurantId, input);
  return {
    serviceDelivery: row.serviceDelivery,
    deliveryFeeFlat: numOrNull(row.deliveryFeeFlat),
    minDeliveryOrder: numOrNull(row.minDeliveryOrder),
    deliveryRadiusKm: numOrNull(row.deliveryRadiusKm),
  };
};
