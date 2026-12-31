import { createHmac, timingSafeEqual } from "node:crypto";

import { HttpError } from "@/lib/http-error";

const REPLAY_WINDOW_MS = 60 * 1000;

export const WORKER_SIGNATURE_HEADER = "x-worker-signature";
export const WORKER_TIMESTAMP_HEADER = "x-worker-timestamp";

const getWorkerSecret = (): string => {
  const secret = process.env.WORKER_SHARED_SECRET?.trim();
  if (!secret) {
    throw new HttpError(
      503,
      "WORKER_AUTH_NOT_CONFIGURED",
      "WORKER_SHARED_SECRET is not configured on the server.",
    );
  }
  return secret;
};

/**
 * Verify an HMAC-SHA256 signed request from the standalone delivery worker.
 * Signature format: hex(HMAC_SHA256(secret, `${timestamp}.${rawBody}`)).
 */
export const verifyWorkerRequestSignature = (
  headers: Headers,
  rawBody: string,
): void => {
  const secret = getWorkerSecret();
  const timestampHeader = headers.get(WORKER_TIMESTAMP_HEADER)?.trim() ?? "";
  const providedSig = headers.get(WORKER_SIGNATURE_HEADER)?.trim() ?? "";

  if (!timestampHeader || !providedSig) {
    throw new HttpError(
      401,
      "MISSING_WORKER_SIGNATURE",
      "Missing worker authentication headers.",
    );
  }

  const tsNum = Number(timestampHeader);
  if (!Number.isFinite(tsNum) || tsNum <= 0) {
    throw new HttpError(
      401,
      "INVALID_WORKER_TIMESTAMP",
      "Invalid worker timestamp header.",
    );
  }

  // Accept either epoch seconds or epoch milliseconds.
  const tsMs = tsNum < 1e12 ? tsNum * 1000 : tsNum;
  if (Math.abs(Date.now() - tsMs) > REPLAY_WINDOW_MS) {
    throw new HttpError(
      401,
      "EXPIRED_WORKER_SIGNATURE",
      "Worker request timestamp outside replay window.",
    );
  }

  const expectedSig = createHmac("sha256", secret)
    .update(`${timestampHeader}.${rawBody}`)
    .digest("hex");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new HttpError(
      401,
      "INVALID_WORKER_SIGNATURE",
      "Invalid worker request signature.",
    );
  }
};
