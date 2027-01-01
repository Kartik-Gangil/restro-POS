"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUserId } from "@/lib/auth-helpers";
import {
  deletePaymentConfigSchema,
  savePaymentConfigSchema,
  type ConfigurablePaymentProvider,
} from "@/lib/validators/payment-config";
import {
  PAYMENT_CONFIG_ERRORS,
  removeRestaurantPaymentConfig,
  saveRestaurantPaymentConfig,
} from "@/services/payment-config.service";

const MESSAGES: Record<string, string> = {
  [PAYMENT_CONFIG_ERRORS.FORBIDDEN]:
    "Only the Restaurant Admin can configure payment providers. Super Admins do not have access.",
  [PAYMENT_CONFIG_ERRORS.RESTAURANT_NOT_FOUND]: "Restaurant not found.",
  [PAYMENT_CONFIG_ERRORS.NOT_FOUND]: "Payment provider configuration not found.",
};

const toError = (err: unknown): string =>
  err instanceof Error
    ? (MESSAGES[err.message] ?? err.message)
    : "Failed to save payment provider settings.";

export const savePaymentConfigAction = async (raw: {
  readonly restaurantId: string;
  readonly provider: ConfigurablePaymentProvider;
  readonly isEnabled: boolean;
  readonly isDefault: boolean;
  readonly mode: "TEST" | "LIVE";
  readonly keyId?: string;
  readonly keySecret?: string;
  readonly webhookSecret?: string;
}): Promise<{ ok: boolean; error?: string }> => {
  try {
    const actorUserId = await getCurrentUserId();
    if (!actorUserId) {
      return { ok: false, error: "Please sign in first." };
    }
    const parsed = savePaymentConfigSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid payment config.",
      };
    }
    await saveRestaurantPaymentConfig(actorUserId, parsed.data);
    revalidatePath("/dashboard/settings");
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: toError(err) };
  }
};

export const deletePaymentConfigAction = async (raw: {
  readonly restaurantId: string;
  readonly provider: ConfigurablePaymentProvider;
}): Promise<{ ok: boolean; error?: string }> => {
  try {
    const actorUserId = await getCurrentUserId();
    if (!actorUserId) {
      return { ok: false, error: "Please sign in first." };
    }
    const parsed = deletePaymentConfigSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid request.",
      };
    }
    await removeRestaurantPaymentConfig(
      actorUserId,
      parsed.data.restaurantId,
      parsed.data.provider,
    );
    revalidatePath("/dashboard/settings");
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: toError(err) };
  }
};
