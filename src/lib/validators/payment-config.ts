import { z } from "zod";

import { idSchema } from "@/lib/validators/shared";

export const CONFIGURABLE_PAYMENT_PROVIDERS = [
  "RAZORPAY",
  "PAYTM",
  "PHONEPE",
  "STRIPE",
  "PINE_LABS",
  "MOSAMBEE",
  "BHARATPE",
] as const;

export type ConfigurablePaymentProvider =
  (typeof CONFIGURABLE_PAYMENT_PROVIDERS)[number];

export const paymentProviderSchema = z.enum(CONFIGURABLE_PAYMENT_PROVIDERS);
export const paymentModeSchema = z.enum(["TEST", "LIVE"]);

const optionalSecret = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().trim().min(4).max(512).optional(),
);

export const savePaymentConfigSchema = z.object({
  restaurantId: idSchema,
  provider: paymentProviderSchema,
  isEnabled: z.boolean(),
  isDefault: z.boolean().default(false),
  mode: paymentModeSchema.default("TEST"),
  keyId: optionalSecret,
  keySecret: optionalSecret,
  webhookSecret: optionalSecret,
});
export type SavePaymentConfigInput = z.infer<typeof savePaymentConfigSchema>;

export const deletePaymentConfigSchema = z.object({
  restaurantId: idSchema,
  provider: paymentProviderSchema,
});
export type DeletePaymentConfigInput = z.infer<typeof deletePaymentConfigSchema>;
