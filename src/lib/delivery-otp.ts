import { createHmac } from "node:crypto";

const getAuthSecret = (): string => {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not set.");
  }
  return secret;
};

/**
 * Derive a deterministic 4-digit delivery handover OTP from the order ID and
 * the timestamp when the OTP was issued. No plaintext OTP is stored in DB,
 * while the customer order API can display the same code verified via scrypt.
 */
export const deriveDeliveryOtp = (orderId: string, sentAt: Date): string => {
  const epochSec = Math.floor(sentAt.getTime() / 1000);
  const digest = createHmac("sha256", `${getAuthSecret()}:delivery-otp`)
    .update(`${orderId}:${epochSec}`)
    .digest();
  const value = digest.readUInt32BE(0) % 9000;
  return String(1000 + value);
};
