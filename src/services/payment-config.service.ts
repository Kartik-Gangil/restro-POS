import type { PaymentProvider } from "@/generated/prisma/client";
import {
  decryptPaymentSecret,
  encryptPaymentSecret,
  hashSecretFingerprint,
  maskKeyHint,
} from "@/lib/payment-crypto";
import {
  CONFIGURABLE_PAYMENT_PROVIDERS,
  type ConfigurablePaymentProvider,
  type SavePaymentConfigInput,
} from "@/lib/validators/payment-config";
import { createAuditLog } from "@/repositories/audit.repository";
import {
  clearDefaultPaymentProvider,
  deletePaymentConfig,
  findPaymentConfig,
  findPaymentConfigsByRestaurant,
  upsertPaymentConfig,
} from "@/repositories/payment-config.repository";
import { findRestaurantMember } from "@/repositories/restaurant-member.repository";
import { findRestaurantById } from "@/repositories/restaurant.repository";
import { findUserById, getUserAuthState } from "@/repositories/user.repository";

export const PAYMENT_CONFIG_ERRORS = {
  FORBIDDEN: "FORBIDDEN",
  RESTAURANT_NOT_FOUND: "RESTAURANT_NOT_FOUND",
  NOT_FOUND: "CONFIG_NOT_FOUND",
} as const;

export interface RestaurantPaymentConfigDTO {
  readonly provider: ConfigurablePaymentProvider;
  readonly isConfigured: boolean;
  readonly isEnabled: boolean;
  readonly isDefault: boolean;
  readonly mode: "TEST" | "LIVE";
  readonly keyIdHint: string | null;
  readonly hasKeySecret: boolean;
  readonly hasWebhookSecret: boolean;
  readonly updatedAt: string | null;
}

export interface DecryptedPaymentConfig {
  readonly provider: PaymentProvider;
  readonly mode: "TEST" | "LIVE";
  readonly isEnabled: boolean;
  readonly isDefault: boolean;
  readonly keyId: string | null;
  readonly keySecret: string | null;
  readonly webhookSecret: string | null;
}

/**
 * STRICT restaurant-admin-only permission check:
 * - SUPER_ADMIN is explicitly DENIED all rights to payment provider configs.
 * - Only the restaurant owner or an enrolled RestaurantMember with role ADMIN
 *   for THAT restaurantId is allowed.
 */
export const canConfigureRestaurantPayments = async (
  actorUserId: string,
  restaurantId: string,
): Promise<boolean> => {
  const auth = await getUserAuthState(actorUserId);
  if (!auth || auth.deletedAt || auth.suspendedAt) {
    return false;
  }
  if (auth.role === "SUPER_ADMIN") {
    return false;
  }

  const restaurant = await findRestaurantById(restaurantId);
  if (!restaurant || restaurant.deletedAt) {
    return false;
  }
  if (restaurant.ownerId === actorUserId) {
    return true;
  }

  const membership = await findRestaurantMember(restaurantId, actorUserId);
  return Boolean(membership && membership.role === "ADMIN");
};

const assertCanConfigure = async (
  actorUserId: string,
  restaurantId: string,
): Promise<void> => {
  const allowed = await canConfigureRestaurantPayments(
    actorUserId,
    restaurantId,
  );
  if (!allowed) {
    throw new Error(PAYMENT_CONFIG_ERRORS.FORBIDDEN);
  }
};

export const listPaymentConfigsForAdmin = async (
  actorUserId: string,
  restaurantId: string,
): Promise<RestaurantPaymentConfigDTO[]> => {
  await assertCanConfigure(actorUserId, restaurantId);
  const rows = await findPaymentConfigsByRestaurant(restaurantId);
  const byProvider = new Map(rows.map((r) => [r.provider, r]));

  return CONFIGURABLE_PAYMENT_PROVIDERS.map((provider) => {
    const row = byProvider.get(provider);
    if (!row) {
      return {
        provider,
        isConfigured: false,
        isEnabled: false,
        isDefault: false,
        mode: "TEST" as const,
        keyIdHint: null,
        hasKeySecret: false,
        hasWebhookSecret: false,
        updatedAt: null,
      };
    }
    return {
      provider,
      isConfigured: Boolean(row.keyIdEncrypted || row.keySecretEncrypted),
      isEnabled: row.isEnabled,
      isDefault: row.isDefault,
      mode: row.mode === "LIVE" ? "LIVE" : "TEST",
      keyIdHint: row.keyIdHint,
      hasKeySecret: Boolean(row.keySecretEncrypted),
      hasWebhookSecret: Boolean(row.webhookSecretEncrypted),
      updatedAt: row.updatedAt.toISOString(),
    };
  });
};

export const saveRestaurantPaymentConfig = async (
  actorUserId: string,
  input: SavePaymentConfigInput,
): Promise<void> => {
  await assertCanConfigure(actorUserId, input.restaurantId);
  const actor = await findUserById(actorUserId);

  if (input.isDefault) {
    await clearDefaultPaymentProvider(input.restaurantId, input.provider);
  }

  await upsertPaymentConfig({
    restaurantId: input.restaurantId,
    provider: input.provider,
    isEnabled: input.isEnabled,
    isDefault: input.isDefault,
    mode: input.mode,
    ...(input.keyId !== undefined
      ? {
          keyIdEncrypted: encryptPaymentSecret(input.keyId),
          keyIdHint: maskKeyHint(input.keyId),
        }
      : {}),
    ...(input.keySecret !== undefined
      ? {
          keySecretEncrypted: encryptPaymentSecret(input.keySecret),
          keySecretHash: hashSecretFingerprint(input.keySecret),
        }
      : {}),
    ...(input.webhookSecret !== undefined
      ? {
          webhookSecretEncrypted: encryptPaymentSecret(input.webhookSecret),
          webhookSecretHash: hashSecretFingerprint(input.webhookSecret),
        }
      : {}),
    configuredById: actorUserId,
  });

  await createAuditLog({
    restaurantId: input.restaurantId,
    actorKind: "MANAGER",
    actorId: actorUserId,
    actorName: actor?.name ?? null,
    action: "PAYMENT_PROVIDER_CONFIGURED",
    entityType: "RestaurantPaymentConfig",
    entityId: `${input.restaurantId}:${input.provider}`,
    reason: `Updated ${input.provider} (${input.mode})`,
    metadata: {
      provider: input.provider,
      mode: input.mode,
      isEnabled: input.isEnabled,
      isDefault: input.isDefault,
      rotatedKeyId: Boolean(input.keyId),
      rotatedKeySecret: Boolean(input.keySecret),
      rotatedWebhookSecret: Boolean(input.webhookSecret),
    },
  });
};

export const removeRestaurantPaymentConfig = async (
  actorUserId: string,
  restaurantId: string,
  provider: ConfigurablePaymentProvider,
): Promise<void> => {
  await assertCanConfigure(actorUserId, restaurantId);
  const existing = await findPaymentConfig(restaurantId, provider);
  if (!existing) {
    throw new Error(PAYMENT_CONFIG_ERRORS.NOT_FOUND);
  }
  const actor = await findUserById(actorUserId);
  await deletePaymentConfig(restaurantId, provider);

  await createAuditLog({
    restaurantId,
    actorKind: "MANAGER",
    actorId: actorUserId,
    actorName: actor?.name ?? null,
    action: "PAYMENT_PROVIDER_REMOVED",
    entityType: "RestaurantPaymentConfig",
    entityId: existing.id,
    reason: `Removed ${provider} configuration`,
    metadata: { provider },
  });
};

/**
 * Server-internal helper for checkout / webhook handlers to read decrypted
 * gateway credentials directly from DB. Never call from client components.
 */
export const getDecryptedPaymentConfig = async (
  restaurantId: string,
  provider: PaymentProvider,
): Promise<DecryptedPaymentConfig | null> => {
  const row = await findPaymentConfig(restaurantId, provider);
  if (!row || !row.isEnabled) {
    return null;
  }
  return {
    provider: row.provider,
    mode: row.mode === "LIVE" ? "LIVE" : "TEST",
    isEnabled: row.isEnabled,
    isDefault: row.isDefault,
    keyId: row.keyIdEncrypted ? decryptPaymentSecret(row.keyIdEncrypted) : null,
    keySecret: row.keySecretEncrypted
      ? decryptPaymentSecret(row.keySecretEncrypted)
      : null,
    webhookSecret: row.webhookSecretEncrypted
      ? decryptPaymentSecret(row.webhookSecretEncrypted)
      : null,
  };
};
