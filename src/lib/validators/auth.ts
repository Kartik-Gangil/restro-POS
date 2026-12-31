import { z } from "zod";

import { emailSchema, phoneSchema } from "@/lib/validators/shared";

export const requestOtpSchema = z.object({ phone: phoneSchema });
export type RequestOtpInput = z.infer<typeof requestOtpSchema>;

/** Firebase ID token returned after successful phone + OTP verification client-side. */
export const verifyFirebaseSchema = z.object({
  idToken: z.string().trim().min(1, "Firebase ID token is required"),
});
export type VerifyFirebaseInput = z.infer<typeof verifyFirebaseSchema>;

export const managerPinSchema = z
  .string()
  .trim()
  .regex(/^\d{4,6}$/, "PIN must be 4–6 digits");

export const setPinSchema = z.object({ pin: managerPinSchema });
export type SetPinInput = z.infer<typeof setPinSchema>;

export const verifyPinSchema = z.object({
  phone: phoneSchema,
  pin: managerPinSchema,
});
export type VerifyPinInput = z.infer<typeof verifyPinSchema>;

export const emailSignupSchema = z.object({
  name: z
    .string()
    .trim()
    .max(120, "Name must be 120 characters or fewer")
    .transform((val) => (val.length > 0 ? val : undefined))
    .optional(),
  email: emailSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be 128 characters or fewer"),
});
export type EmailSignupInput = z.infer<typeof emailSignupSchema>;

export const emailLoginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password must be 128 characters or fewer"),
});
export type EmailLoginInput = z.infer<typeof emailLoginSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, "Reset token is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be 128 characters or fewer"),
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
