import { createHmac, timingSafeEqual } from "node:crypto";

const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

const getAuthSecret = (): string => {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not set.");
  }
  return secret;
};

const signPayload = (encodedPayload: string, passwordHash: string): string =>
  createHmac("sha256", `${getAuthSecret()}:pwreset:${passwordHash}`)
    .update(encodedPayload)
    .digest("base64url");

export interface ResetTokenPayload {
  readonly uid: string;
  readonly exp: number;
}

/**
 * Create a self-invalidating password reset token bound to the user's current
 * passwordHash. Once the password changes, old tokens fail verification.
 */
export const createPasswordResetToken = (
  userId: string,
  passwordHash: string,
): string => {
  const payload: ResetTokenPayload = {
    uid: userId,
    exp: Date.now() + RESET_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const sig = signPayload(encoded, passwordHash);
  return `${encoded}.${sig}`;
};

/** Decode the user ID from a reset token without trusting its signature yet. */
export const peekPasswordResetUserId = (token: string): string | null => {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0]) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(parts[0], "base64url").toString("utf8"),
    ) as Partial<ResetTokenPayload>;
    if (
      typeof parsed.uid !== "string" ||
      parsed.uid.length === 0 ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
};

/** Verify a reset token against the user's current passwordHash in constant time. */
export const verifyPasswordResetToken = (
  token: string,
  passwordHash: string,
): ResetTokenPayload | null => {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }
  const [encoded, providedSig] = parts;
  const expectedSig = signPayload(encoded, passwordHash);

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<ResetTokenPayload>;
    if (
      typeof parsed.uid !== "string" ||
      parsed.uid.length === 0 ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return { uid: parsed.uid, exp: parsed.exp };
  } catch {
    return null;
  }
};
