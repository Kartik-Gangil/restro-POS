import { createHash } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

export type StorageDriver = "cloudinary" | "s3" | "local";

const env = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required env var: ${key}`);
  }
  return value;
};

const hasCloudinaryEnv = (): boolean =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );

/**
 * Active storage backend:
 * - Explicit `STORAGE_DRIVER` ("cloudinary" | "s3" | "local") wins.
 * - Otherwise auto-uses "cloudinary" when CLOUDINARY_* creds are present.
 * - Defaults to "s3" (existing Supabase S3 / AWS S3 setup).
 */
export const getStorageDriver = (): StorageDriver => {
  const raw = process.env.STORAGE_DRIVER?.trim().toLowerCase();
  if (raw === "cloudinary" || raw === "s3" || raw === "local") {
    return raw;
  }
  if (hasCloudinaryEnv()) {
    return "cloudinary";
  }
  return "s3";
};

// ── S3 / Supabase S3 Adapter ─────────────────────────────────────────────────
let cachedS3: S3Client | undefined;

const s3 = (): S3Client => {
  cachedS3 ??= new S3Client({
    endpoint: env("SUPABASE_S3_ENDPOINT"),
    region: env("SUPABASE_S3_REGION"),
    forcePathStyle: true,
    credentials: {
      accessKeyId: env("SUPABASE_S3_ACCESS_KEY"),
      secretAccessKey: env("SUPABASE_S3_SECRET_KEY"),
    },
  });
  return cachedS3;
};

const s3PutObject = async (
  key: string,
  body: Buffer,
  contentType: string,
): Promise<void> => {
  await s3().send(
    new PutObjectCommand({
      Bucket: env("SUPABASE_S3_BUCKET_NAME"),
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
};

const s3DeleteObject = async (key: string): Promise<void> => {
  await s3().send(
    new DeleteObjectCommand({
      Bucket: env("SUPABASE_S3_BUCKET_NAME"),
      Key: key,
    }),
  );
};

const s3PublicUrl = (key: string): string => {
  const base = env("SUPABASE_S3_ENDPOINT").replace(/\/s3\/?$/, "");
  return `${base}/object/public/${env("SUPABASE_S3_BUCKET_NAME")}/${key}`;
};

// ── Cloudinary REST Adapter (no SDK / no sharp needed) ───────────────────────
const toCloudinaryPublicId = (key: string): string => {
  const prefix = process.env.CLOUDINARY_FOLDER?.trim() || "restro-pos";
  const withoutExt = key.replace(/^\/+/, "").replace(/\.[a-z0-9]+$/i, "");
  return `${prefix}/${withoutExt}`;
};

const signCloudinaryParams = (
  params: Record<string, string>,
  apiSecret: string,
): string => {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(`${sorted}${apiSecret}`).digest("hex");
};

const cloudinaryPutObject = async (
  key: string,
  body: Buffer,
  contentType: string,
): Promise<void> => {
  const cloudName = env("CLOUDINARY_CLOUD_NAME");
  const apiKey = env("CLOUDINARY_API_KEY");
  const apiSecret = env("CLOUDINARY_API_SECRET");
  const publicId = toCloudinaryPublicId(key);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const resourceType = contentType.startsWith("video/") ? "video" : "image";

  const signParams: Record<string, string> = {
    invalidate: "true",
    overwrite: "true",
    public_id: publicId,
    timestamp,
  };
  const signature = signCloudinaryParams(signParams, apiSecret);

  const form = new FormData();
  form.append("file", `data:${contentType};base64,${body.toString("base64")}`);
  form.append("api_key", apiKey);
  form.append("timestamp", timestamp);
  form.append("public_id", publicId);
  form.append("overwrite", "true");
  form.append("invalidate", "true");
  form.append("signature", signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
    { method: "POST", body: form },
  );
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `Cloudinary upload failed (${response.status}): ${errText.slice(0, 200)}`,
    );
  }
};

const cloudinaryDeleteObject = async (key: string): Promise<void> => {
  const cloudName = env("CLOUDINARY_CLOUD_NAME");
  const apiKey = env("CLOUDINARY_API_KEY");
  const apiSecret = env("CLOUDINARY_API_SECRET");
  const publicId = toCloudinaryPublicId(key);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const resourceType = /\.(mp4|mov|webm)$/i.test(key) ? "video" : "image";

  const signature = signCloudinaryParams(
    { invalidate: "true", public_id: publicId, timestamp },
    apiSecret,
  );

  const form = new FormData();
  form.append("public_id", publicId);
  form.append("api_key", apiKey);
  form.append("timestamp", timestamp);
  form.append("invalidate", "true");
  form.append("signature", signature);

  await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`,
    { method: "POST", body: form },
  );
};

const cloudinaryPublicUrl = (key: string): string => {
  const cloudName = env("CLOUDINARY_CLOUD_NAME");
  const publicId = toCloudinaryPublicId(key);
  const isVideo = /\.(mp4|mov|webm)$/i.test(key);
  const resourceType = isVideo ? "video" : "image";
  const transform = isVideo ? "f_auto,q_auto" : "f_auto,q_auto,w_1600,c_limit";
  return `https://res.cloudinary.com/${cloudName}/${resourceType}/upload/${transform}/${publicId}`;
};

// ── Local Disk Adapter (for Lightsail / VPS deployments) ─────────────────────
const localRoot = (): string =>
  path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.LOCAL_STORAGE_DIR?.trim() || "uploads");

const resolveSafeLocalPath = (key: string): string => {
  const root = localRoot();
  const normalized = key.replace(/^\/+/, "").replace(/\.\./g, "");
  const full = path.resolve(root, normalized);
  if (!full.startsWith(root + path.sep)) {
    throw new Error("Invalid local storage key.");
  }
  return full;
};

const localPutObject = async (key: string, body: Buffer): Promise<void> => {
  const target = resolveSafeLocalPath(key);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, body);
};

const localDeleteObject = async (key: string): Promise<void> => {
  const target = resolveSafeLocalPath(key);
  await unlink(target).catch(() => undefined);
};

const localPublicUrl = (key: string): string => {
  const base = (
    process.env.LOCAL_STORAGE_PUBLIC_URL?.trim() || "/uploads"
  ).replace(/\/+$/, "");
  return `${base}/${key.replace(/^\/+/, "")}`;
};

// ── Unified Public API ───────────────────────────────────────────────────────
export const putObject = async (
  key: string,
  body: Buffer,
  contentType: string,
): Promise<void> => {
  const driver = getStorageDriver();
  if (driver === "cloudinary") {
    await cloudinaryPutObject(key, body, contentType);
    return;
  }
  if (driver === "local") {
    await localPutObject(key, body);
    return;
  }
  await s3PutObject(key, body, contentType);
};

export const deleteObject = async (key: string): Promise<void> => {
  const driver = getStorageDriver();
  if (driver === "cloudinary") {
    await cloudinaryDeleteObject(key);
    return;
  }
  if (driver === "local") {
    await localDeleteObject(key);
    return;
  }
  await s3DeleteObject(key);
};

export const publicUrl = (key: string): string => {
  const driver = getStorageDriver();
  if (driver === "cloudinary") {
    return cloudinaryPublicUrl(key);
  }
  if (driver === "local") {
    return localPublicUrl(key);
  }
  return s3PublicUrl(key);
};
