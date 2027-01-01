import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const PREFIX = "enc_v1";

const deriveMasterKey = (): Buffer => {
  const secret =
    process.env.PAYMENT_CONFIG_ENCRYPTION_KEY?.trim() ||
    process.env.AUTH_SECRET?.trim();
  if (!secret) {
    throw new Error(
      "Missing PAYMENT_CONFIG_ENCRYPTION_KEY (or AUTH_SECRET) for payment credential encryption.",
    );
  }
  return createHash("sha256").update(secret, "utf8").digest();
};

/** Encrypt a gateway secret with AES-256-GCM for reversible DB storage. */
export const encryptPaymentSecret = (plaintext: string): string => {
  const key = deriveMasterKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
};

/** Decrypt a stored AES-256-GCM gateway secret for server-side API/webhook use. */
export const decryptPaymentSecret = (stored: string): string => {
  const parts = stored.split(":");
  if (parts.length !== 4 || parts[0] !== PREFIX) {
    throw new Error("Invalid encrypted payment secret format.");
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const key = deriveMasterKey();
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
};

/** One-way SHA-256 fingerprint for audit/rotation tracking without exposing plaintext. */
export const hashSecretFingerprint = (plaintext: string): string =>
  createHash("sha256").update(plaintext, "utf8").digest("hex");

/** Non-sensitive masked hint for UI display (last 4 characters only). */
export const maskKeyHint = (value: string): string => {
  const trimmed = value.trim();
  if (trimmed.length <= 4) {
    return "****";
  }
  return `****${trimmed.slice(-4)}`;
};
