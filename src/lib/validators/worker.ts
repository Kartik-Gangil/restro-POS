import { z } from "zod";

export const deliveryCheckpointItemSchema = z.object({
  deliveryId: z.string().trim().min(1).max(128),
  riderId: z.string().trim().min(1).max(128),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  ts: z.number().int().positive(),
  note: z.string().trim().max(240).optional(),
});

export const deliveryCheckpointBatchSchema = z.object({
  checkpoints: z.array(deliveryCheckpointItemSchema).min(1).max(200),
});

export const workerOtpVerifySchema = z.object({
  riderId: z.string().trim().min(1).max(128),
  otp: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "OTP must be 4 digits."),
  lat: z.number().finite().min(-90).max(90).optional(),
  lng: z.number().finite().min(-180).max(180).optional(),
  note: z.string().trim().max(240).optional(),
});

export type DeliveryCheckpointItem = z.infer<
  typeof deliveryCheckpointItemSchema
>;
export type DeliveryCheckpointBatchInput = z.infer<
  typeof deliveryCheckpointBatchSchema
>;
export type WorkerOtpVerifyInput = z.infer<typeof workerOtpVerifySchema>;
