"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getAdminContextOrNull, isSuperAdmin } from "@/lib/admin-auth";
import {
  changeUserRole,
  setRestaurantActiveStatus,
  setUserSuspendedStatus,
} from "@/services/super-admin.service";

const toggleRestaurantSchema = z.object({
  restaurantId: z.string().trim().min(1),
  isActive: z.boolean(),
});

const updateUserRoleSchema = z.object({
  userId: z.string().trim().min(1),
  role: z.enum(["MANAGER", "ADMIN", "SUPER_ADMIN"]),
});

const toggleSuspendSchema = z.object({
  userId: z.string().trim().min(1),
  suspended: z.boolean(),
});

const requireSuperAdminCtx = async () => {
  const ctx = await getAdminContextOrNull();
  if (!ctx || !isSuperAdmin(ctx.role)) {
    throw new Error("SUPER_ADMIN_REQUIRED");
  }
  return ctx;
};

export const toggleRestaurantActiveAction = async (raw: {
  readonly restaurantId: string;
  readonly isActive: boolean;
}): Promise<{ ok: boolean; error?: string }> => {
  try {
    await requireSuperAdminCtx();
    const parsed = toggleRestaurantSchema.parse(raw);
    await setRestaurantActiveStatus(parsed.restaurantId, parsed.isActive);
    revalidatePath("/admin");
    revalidatePath("/admin/restaurants");
    revalidatePath(`/admin/restaurants/${parsed.restaurantId}`);
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update restaurant",
    };
  }
};

export const updateUserRoleAction = async (raw: {
  readonly userId: string;
  readonly role: "MANAGER" | "ADMIN" | "SUPER_ADMIN";
}): Promise<{ ok: boolean; error?: string }> => {
  try {
    const ctx = await requireSuperAdminCtx();
    const parsed = updateUserRoleSchema.parse(raw);
    await changeUserRole(ctx.userId, parsed.userId, parsed.role);
    revalidatePath("/admin");
    revalidatePath("/admin/users");
    return { ok: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update role";
    return {
      ok: false,
      error:
        msg === "CANNOT_DEMOTE_SELF"
          ? "You cannot remove your own Super Admin role."
          : msg,
    };
  }
};

export const toggleUserSuspendAction = async (raw: {
  readonly userId: string;
  readonly suspended: boolean;
}): Promise<{ ok: boolean; error?: string }> => {
  try {
    const ctx = await requireSuperAdminCtx();
    const parsed = toggleSuspendSchema.parse(raw);
    await setUserSuspendedStatus(ctx.userId, parsed.userId, parsed.suspended);
    revalidatePath("/admin");
    revalidatePath("/admin/users");
    return { ok: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update user";
    return {
      ok: false,
      error:
        msg === "CANNOT_SUSPEND_SELF"
          ? "You cannot suspend your own account."
          : msg,
    };
  }
};
