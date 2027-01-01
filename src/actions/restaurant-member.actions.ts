"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUserId } from "@/lib/auth-helpers";
import {
  enrollMemberSchema,
  removeMemberSchema,
  updateMemberRoleSchema,
} from "@/lib/validators/restaurant-member";
import {
  MEMBER_ERRORS,
  changeRestaurantMemberRole,
  enrollRestaurantMember,
  removeRestaurantMember,
} from "@/services/restaurant-member.service";

const ERROR_MESSAGES: Record<string, string> = {
  [MEMBER_ERRORS.FORBIDDEN]:
    "You do not have permission to manage users for this restaurant.",
  [MEMBER_ERRORS.RESTAURANT_NOT_FOUND]: "Restaurant not found.",
  [MEMBER_ERRORS.USER_REQUIRED]: "Enter a phone number or email address.",
  [MEMBER_ERRORS.OWNER_MISMATCH]:
    "That phone and email belong to two different accounts. Enter only one of them.",
  [MEMBER_ERRORS.MEMBER_NOT_FOUND]: "Enrolled user not found.",
  [MEMBER_ERRORS.CANNOT_REMOVE_OWNER]:
    "The primary restaurant owner cannot be removed.",
  [MEMBER_ERRORS.CANNOT_DEMOTE_OWNER]:
    "The primary restaurant owner must stay an Admin.",
};

const formatError = (err: unknown): string => {
  if (err instanceof Error) {
    return ERROR_MESSAGES[err.message] ?? err.message;
  }
  return "Something went wrong. Please try again.";
};

const revalidateMemberPaths = (restaurantId: string) => {
  revalidatePath(`/admin/restaurants/${restaurantId}`);
  revalidatePath("/dashboard/settings");
};

export const enrollRestaurantMemberAction = async (raw: {
  readonly restaurantId: string;
  readonly phone?: string;
  readonly email?: string;
  readonly name?: string;
  readonly role: "MANAGER" | "ADMIN";
}): Promise<{ ok: boolean; isNewUser?: boolean; error?: string }> => {
  try {
    const actorUserId = await getCurrentUserId();
    if (!actorUserId) {
      return { ok: false, error: "Please sign in first." };
    }
    const parsed = enrollMemberSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid input.",
      };
    }
    const result = await enrollRestaurantMember(actorUserId, parsed.data);
    revalidateMemberPaths(parsed.data.restaurantId);
    return { ok: true, isNewUser: result.isNewUser };
  } catch (err: unknown) {
    return { ok: false, error: formatError(err) };
  }
};

export const updateRestaurantMemberRoleAction = async (raw: {
  readonly restaurantId: string;
  readonly userId: string;
  readonly role: "MANAGER" | "ADMIN";
}): Promise<{ ok: boolean; error?: string }> => {
  try {
    const actorUserId = await getCurrentUserId();
    if (!actorUserId) {
      return { ok: false, error: "Please sign in first." };
    }
    const parsed = updateMemberRoleSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid input.",
      };
    }
    await changeRestaurantMemberRole(actorUserId, parsed.data);
    revalidateMemberPaths(parsed.data.restaurantId);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: formatError(err) };
  }
};

export const removeRestaurantMemberAction = async (raw: {
  readonly restaurantId: string;
  readonly userId: string;
}): Promise<{ ok: boolean; error?: string }> => {
  try {
    const actorUserId = await getCurrentUserId();
    if (!actorUserId) {
      return { ok: false, error: "Please sign in first." };
    }
    const parsed = removeMemberSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid input.",
      };
    }
    await removeRestaurantMember(actorUserId, parsed.data);
    revalidateMemberPaths(parsed.data.restaurantId);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: formatError(err) };
  }
};
