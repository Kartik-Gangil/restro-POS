import type {
  PaymentProvider,
  RestaurantPaymentConfig,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const findPaymentConfigsByRestaurant = (
  restaurantId: string,
): Promise<RestaurantPaymentConfig[]> =>
  prisma.restaurantPaymentConfig.findMany({
    where: { restaurantId },
    orderBy: { provider: "asc" },
  });

export const findPaymentConfig = (
  restaurantId: string,
  provider: PaymentProvider,
): Promise<RestaurantPaymentConfig | null> =>
  prisma.restaurantPaymentConfig.findUnique({
    where: { restaurantId_provider: { restaurantId, provider } },
  });

export const clearDefaultPaymentProvider = (
  restaurantId: string,
  exceptProvider: PaymentProvider,
) =>
  prisma.restaurantPaymentConfig.updateMany({
    where: {
      restaurantId,
      isDefault: true,
      provider: { not: exceptProvider },
    },
    data: { isDefault: false },
  });

export const upsertPaymentConfig = (data: {
  readonly restaurantId: string;
  readonly provider: PaymentProvider;
  readonly isEnabled: boolean;
  readonly isDefault: boolean;
  readonly mode: "TEST" | "LIVE";
  readonly keyIdEncrypted?: string | null;
  readonly keySecretEncrypted?: string | null;
  readonly webhookSecretEncrypted?: string | null;
  readonly keyIdHint?: string | null;
  readonly keySecretHash?: string | null;
  readonly webhookSecretHash?: string | null;
  readonly configuredById: string;
}): Promise<RestaurantPaymentConfig> =>
  prisma.restaurantPaymentConfig.upsert({
    where: {
      restaurantId_provider: {
        restaurantId: data.restaurantId,
        provider: data.provider,
      },
    },
    create: {
      restaurantId: data.restaurantId,
      provider: data.provider,
      isEnabled: data.isEnabled,
      isDefault: data.isDefault,
      mode: data.mode,
      keyIdEncrypted: data.keyIdEncrypted ?? null,
      keySecretEncrypted: data.keySecretEncrypted ?? null,
      webhookSecretEncrypted: data.webhookSecretEncrypted ?? null,
      keyIdHint: data.keyIdHint ?? null,
      keySecretHash: data.keySecretHash ?? null,
      webhookSecretHash: data.webhookSecretHash ?? null,
      configuredById: data.configuredById,
    },
    update: {
      isEnabled: data.isEnabled,
      isDefault: data.isDefault,
      mode: data.mode,
      ...(data.keyIdEncrypted !== undefined
        ? { keyIdEncrypted: data.keyIdEncrypted }
        : {}),
      ...(data.keySecretEncrypted !== undefined
        ? { keySecretEncrypted: data.keySecretEncrypted }
        : {}),
      ...(data.webhookSecretEncrypted !== undefined
        ? { webhookSecretEncrypted: data.webhookSecretEncrypted }
        : {}),
      ...(data.keyIdHint !== undefined ? { keyIdHint: data.keyIdHint } : {}),
      ...(data.keySecretHash !== undefined
        ? { keySecretHash: data.keySecretHash }
        : {}),
      ...(data.webhookSecretHash !== undefined
        ? { webhookSecretHash: data.webhookSecretHash }
        : {}),
      configuredById: data.configuredById,
    },
  });

export const deletePaymentConfig = (
  restaurantId: string,
  provider: PaymentProvider,
) =>
  prisma.restaurantPaymentConfig.delete({
    where: { restaurantId_provider: { restaurantId, provider } },
  });
