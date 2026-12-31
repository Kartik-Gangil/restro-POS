import { z } from "zod";

import { nameSchema, phoneSchema } from "@/lib/validators/shared";

export const createDeliveryPartnerSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  vehicleType: z.string().trim().max(40).optional(),
  vehicleNumber: z.string().trim().max(30).optional(),
  isVerified: z.boolean().default(true),
});
export type CreateDeliveryPartnerInput = z.infer<
  typeof createDeliveryPartnerSchema
>;

export const updateDeliveryPartnerSchema = z.object({
  id: z.string().trim().min(1),
  name: nameSchema.optional(),
  vehicleType: z.string().trim().max(40).nullable().optional(),
  vehicleNumber: z.string().trim().max(30).nullable().optional(),
  isVerified: z.boolean().optional(),
  isActive: z.boolean().optional(),
  status: z.enum(["AVAILABLE", "BUSY", "OFFLINE", "SUSPENDED"]).optional(),
});
export type UpdateDeliveryPartnerInput = z.infer<
  typeof updateDeliveryPartnerSchema
>;

export const assignDeliveryPartnerSchema = z.object({
  orderId: z.string().trim().min(1),
  deliveryPartnerId: z.string().trim().min(1),
  generateOtp: z.boolean().default(false),
});
export type AssignDeliveryPartnerInput = z.infer<
  typeof assignDeliveryPartnerSchema
>;

export const deliverySettingsSchema = z.object({
  serviceDelivery: z.boolean(),
  deliveryFeeFlat: z.number().min(0).max(10000).nullable(),
  minDeliveryOrder: z.number().min(0).max(100000).nullable(),
  deliveryRadiusKm: z.number().min(0).max(200).nullable(),
});
export type DeliverySettingsInput = z.infer<typeof deliverySettingsSchema>;
