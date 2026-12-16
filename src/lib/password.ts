import { hashScrypt, verifyScrypt } from "@/lib/scrypt";

/** Hash an account password with scrypt + a random per-user salt. */
export const hashPassword = (password: string): string => hashScrypt(password);

/** Constant-time verify a password against a stored `scrypt$salt$hash` value. */
export const verifyPassword = (password: string, stored: string): boolean =>
  verifyScrypt(password, stored);
