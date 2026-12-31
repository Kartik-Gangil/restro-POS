import { z } from "zod";

export const riderVerifyOtpSchema = z.object({
  idToken: z.string().trim().min(10, "Missing Firebase ID token"),
});
export type RiderVerifyOtpInput = z.infer<typeof riderVerifyOtpSchema>;

export const riderAvailabilitySchema = z.object({
  status: z.enum(["AVAILABLE", "OFFLINE"]),
});
export type RiderAvailabilityInput = z.infer<typeof riderAvailabilitySchema>;

export const deliveryActionSchema = z.enum([
  "accept",
  "pickup",
  "out-for-delivery",
  "deliver",
  "fail",
]);
export type DeliveryAction = z.infer<typeof deliveryActionSchema>;

export const deliveryActionBodySchema = z.object({
  otp: z.string().trim().regex(/^\d{4}$/, "Enter a 4-digit OTP").optional(),
  codCollected: z.boolean().optional(),
  reason: z.string().trim().min(1).max(200).optional(),
  note: z.string().trim().max(500).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});
export type DeliveryActionBody = z.infer<typeof deliveryActionBodySchema>;

export const riderLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export type RiderLocationInput = z.infer<typeof riderLocationSchema>;

export const riderPushTokenSchema = z.object({
  deviceId: z.string().trim().min(1).max(120),
  expoPushToken: z.string().trim().min(1).max(255),
  platform: z.enum(["ios", "android"]),
  appVersion: z.string().trim().min(1).max(40),
  locale: z.string().trim().min(1).max(20).default("en-IN"),
});
