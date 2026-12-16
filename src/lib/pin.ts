import { hashScrypt, verifyScrypt } from "@/lib/scrypt";

/**
 * Hash a sign-in PIN with scrypt + a random per-user salt.
 * Returns a self-describing string: `scrypt$<saltHex>$<derivedHex>`.
 * Unlike the staff PIN (deterministic HMAC for uniqueness lookups), a login
 * PIN is salted + slow so a DB leak can't trivially recover it.
 */
export const hashPin = (pin: string): string => hashScrypt(pin);

/** Constant-time verify a PIN against a stored `scrypt$salt$hash` value. */
export const verifyPin = (pin: string, stored: string): boolean =>
  verifyScrypt(pin, stored);
