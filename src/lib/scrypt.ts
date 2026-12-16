import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

/**
 * Hash a secret (PIN or password) with scrypt + a random per-user salt.
 * Returns a self-describing string: `scrypt$<saltHex>$<derivedHex>`.
 */
export const hashScrypt = (secret: string): string => {
  const salt = randomBytes(16);
  const derived = scryptSync(secret, salt, KEY_LENGTH);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
};

/** Constant-time verify a secret against a stored `scrypt$salt$hash` value. */
export const verifyScrypt = (secret: string, stored: string): boolean => {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) {
    return false;
  }
  const expected = Buffer.from(hashHex, "hex");
  if (expected.length === 0) {
    return false;
  }
  const derived = scryptSync(secret, Buffer.from(saltHex, "hex"), KEY_LENGTH);
  return (
    derived.length === expected.length && timingSafeEqual(derived, expected)
  );
};
