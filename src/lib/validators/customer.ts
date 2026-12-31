import { z } from "zod";

import { emailSchema, nameSchema, phoneSchema } from "@/lib/validators/shared";

export const customerVerifyOtpSchema = z.object({
  idToken: z.string().trim().min(10, "Missing Firebase ID token"),
});
export type CustomerVerifyOtpInput = z.infer<typeof customerVerifyOtpSchema>;

export const customerProfileUpdateSchema = z.object({
  name: nameSchema.optional(),
  email: emailSchema.nullable().optional(),
});
export type CustomerProfileUpdateInput = z.infer<
  typeof customerProfileUpdateSchema
>;

export const customerAddressCreateSchema = z.object({
  label: z.string().trim().min(1).max(40),
  recipientName: nameSchema.optional(),
  recipientPhone: phoneSchema.optional(),
  addressLine1: z.string().trim().min(3).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  landmark: z.string().trim().max(120).optional(),
  city: z.string().trim().min(1).max(80),
  state: z.string().trim().max(80).optional(),
  postalCode: z.string().trim().max(20).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  isDefault: z.boolean().optional(),
});
export type CustomerAddressCreateInput = z.infer<
  typeof customerAddressCreateSchema
>;

export const customerAddressUpdateSchema = customerAddressCreateSchema.partial();
export type CustomerAddressUpdateInput = z.infer<
  typeof customerAddressUpdateSchema
>;

export const customerPushTokenSchema = z.object({
  deviceId: z.string().trim().min(1).max(120),
  expoPushToken: z.string().trim().min(1).max(255),
  platform: z.enum(["ios", "android"]),
  appVersion: z.string().trim().min(1).max(40),
  locale: z.string().trim().min(1).max(20).default("en-IN"),
});
