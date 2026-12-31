import { createHmac } from "node:crypto";

import {
  WORKER_SIGNATURE_HEADER,
  WORKER_TIMESTAMP_HEADER,
} from "@/lib/worker-auth";

type OtpSyncPayload =
  | {
      readonly deliveryId: string;
      readonly action: "set";
      readonly otpHash: string;
    }
  | {
      readonly deliveryId: string;
      readonly action: "clear";
    };

/**
 * Best-effort HMAC-signed sync to restro-delivery-worker (`/internal/otp/sync`).
 * Never throws or blocks POS assignment / delivery completion if the worker is
 * unconfigured, sleeping, or unreachable (Postgres remains source of truth).
 */
export const syncDeliveryOtpToWorker = async (
  payload: OtpSyncPayload,
): Promise<void> => {
  const baseUrl = process.env.WORKER_URL?.trim().replace(/\/$/, "");
  const secret = process.env.WORKER_SHARED_SECRET?.trim();
  if (!baseUrl || !secret) {
    return;
  }

  const rawBody = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(`${baseUrl}/internal/otp/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [WORKER_TIMESTAMP_HEADER]: timestamp,
          [WORKER_SIGNATURE_HEADER]: signature,
        },
        body: rawBody,
        signal: controller.signal,
      });
      if (!res.ok) {
        console.warn(
          `[worker-sync] /internal/otp/sync returned HTTP ${res.status} for ${payload.deliveryId}`,
        );
      }
    } finally {
      clearTimeout(timeout);
    }
  } catch (err: unknown) {
    console.warn(
      `[worker-sync] failed to reach worker for ${payload.deliveryId}:`,
      err instanceof Error ? err.message : String(err),
    );
  }
};
