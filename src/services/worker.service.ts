import type { DeliveryStatus } from "@/generated/prisma/client";
import { HttpError } from "@/lib/http-error";
import { verifyScrypt } from "@/lib/scrypt";
import type {
  DeliveryCheckpointItem,
  WorkerOtpVerifyInput,
} from "@/lib/validators/worker";
import {
  completeDeliveryAtomically,
  findDeliveryForCheckpoint,
  findDeliveryForOtpFallback,
  persistDeliveryCheckpoint,
} from "@/repositories/worker.repository";

const ACTIVE_DELIVERY_STATUSES: ReadonlySet<DeliveryStatus> = new Set([
  "ASSIGNED",
  "ACCEPTED",
  "PICKED_UP",
  "OUT_FOR_DELIVERY",
]);

export interface CheckpointIngestResult {
  readonly accepted: number;
  readonly skipped: number;
}

/**
 * Persist batched GPS checkpoints flushed from the Redis worker into Postgres.
 * Only accepts checkpoints for active deliveries belonging to the matching rider.
 */
export const ingestDeliveryCheckpoints = async (
  checkpoints: readonly DeliveryCheckpointItem[],
): Promise<CheckpointIngestResult> => {
  let accepted = 0;
  let skipped = 0;

  for (const cp of checkpoints) {
    const row = await findDeliveryForCheckpoint(cp.deliveryId);
    if (
      !row ||
      row.deliveryPartnerId !== cp.riderId ||
      !ACTIVE_DELIVERY_STATUSES.has(row.status)
    ) {
      skipped += 1;
      continue;
    }

    const recordedAt = new Date(cp.ts);
    const prevAt = row.deliveryPartner?.lastLocationAt ?? null;
    const updatePartnerLocation =
      !prevAt || recordedAt.getTime() >= prevAt.getTime();

    await persistDeliveryCheckpoint({
      deliveryId: row.id,
      riderId: cp.riderId,
      lat: cp.lat,
      lng: cp.lng,
      recordedAt,
      updatePartnerLocation,
      note: cp.note,
    });
    accepted += 1;
  }

  return { accepted, skipped };
};

export interface DeliveryOtpFallbackDTO {
  readonly deliveryId: string;
  readonly riderId: string | null;
  readonly status: DeliveryStatus;
  readonly otpHash: string | null;
  readonly otpSentAt: string | null;
}

/** Rehydrate a missing Redis OTP hash from Postgres after a Redis restart/flush. */
export const getDeliveryOtpFallback = async (
  deliveryId: string,
): Promise<DeliveryOtpFallbackDTO> => {
  const row = await findDeliveryForOtpFallback(deliveryId);
  if (!row) {
    throw new HttpError(404, "DELIVERY_NOT_FOUND", "Delivery not found.");
  }

  return {
    deliveryId: row.id,
    riderId: row.deliveryPartnerId,
    status: row.status,
    otpHash: ACTIVE_DELIVERY_STATUSES.has(row.status)
      ? row.deliveryOtpHash
      : null,
    otpSentAt:
      ACTIVE_DELIVERY_STATUSES.has(row.status) && row.deliveryOtpSentAt
        ? row.deliveryOtpSentAt.toISOString()
        : null,
  };
};

/**
 * Direct Postgres OTP verification + atomic OUT_FOR_DELIVERY -> DELIVERED
 * transition when the worker hits a Redis cache miss.
 */
export const verifyDeliveryOtpFallback = async (
  deliveryId: string,
  input: WorkerOtpVerifyInput,
) => {
  const row = await findDeliveryForOtpFallback(deliveryId);
  if (!row || row.deliveryPartnerId !== input.riderId) {
    throw new HttpError(404, "DELIVERY_NOT_FOUND", "Delivery not found.");
  }
  if (row.status !== "OUT_FOR_DELIVERY") {
    throw new HttpError(
      409,
      "INVALID_TRANSITION",
      `Cannot complete delivery when status is "${row.status}".`,
    );
  }
  if (row.deliveryOtpHash && !verifyScrypt(input.otp, row.deliveryOtpHash)) {
    throw new HttpError(400, "INVALID_OTP", "Invalid delivery handover OTP.");
  }

  const updated = await completeDeliveryAtomically({
    deliveryId: row.id,
    riderId: input.riderId,
    lat: input.lat,
    lng: input.lng,
    note: input.note,
  });

  if (!updated) {
    throw new HttpError(
      409,
      "INVALID_TRANSITION",
      "Delivery was already updated by another request.",
    );
  }

  return {
    deliveryId: updated.id,
    status: updated.status,
    deliveredAt: updated.deliveredAt?.toISOString() ?? null,
  };
};
