import type { UserRole } from "@/generated/prisma/client";
import type {
  EnrollMemberInput,
  RemoveMemberInput,
  UpdateMemberRoleInput,
} from "@/lib/validators/restaurant-member";
import { createAuditLog } from "@/repositories/audit.repository";
import {
  deleteRestaurantMember,
  findRestaurantMember,
  findRestaurantMembers,
  updateRestaurantMemberRole,
  upsertRestaurantMember,
} from "@/repositories/restaurant-member.repository";
import { findRestaurantById } from "@/repositories/restaurant.repository";
import {
  createUser,
  findUserByEmail,
  findUserById,
  findUserByPhone,
  getUserAuthState,
} from "@/repositories/user.repository";

export const MEMBER_ERRORS = {
  FORBIDDEN: "FORBIDDEN",
  RESTAURANT_NOT_FOUND: "RESTAURANT_NOT_FOUND",
  USER_REQUIRED: "USER_REQUIRED",
  OWNER_MISMATCH: "OWNER_MISMATCH",
  MEMBER_NOT_FOUND: "MEMBER_NOT_FOUND",
  CANNOT_REMOVE_OWNER: "CANNOT_REMOVE_OWNER",
  CANNOT_DEMOTE_OWNER: "CANNOT_DEMOTE_OWNER",
} as const;

export interface RestaurantMemberDTO {
  readonly userId: string;
  readonly name: string | null;
  readonly phone: string | null;
  readonly email: string | null;
  readonly role: UserRole;
  readonly globalRole: UserRole;
  readonly isPrimaryOwner: boolean;
  readonly isSuspended: boolean;
  readonly createdAt: string;
}

export interface RestaurantMembersViewDTO {
  readonly restaurantId: string;
  readonly ownerId: string;
  readonly members: readonly RestaurantMemberDTO[];
}

/**
 * DB-backed scope check:
 * - SUPER_ADMIN: allowed for ALL restaurants.
 * - Restaurant owner or enrolled ADMIN member: allowed for THAT restaurant only.
 * - Everyone else (including MANAGER, suspended/deleted users): denied.
 */
export const canManageRestaurantMembers = async (
  actorUserId: string,
  restaurantId: string,
): Promise<boolean> => {
  const auth = await getUserAuthState(actorUserId);
  if (!auth || auth.deletedAt || auth.suspendedAt) {
    return false;
  }
  if (auth.role === "SUPER_ADMIN") {
    return true;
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

const assertCanManage = async (actorUserId: string, restaurantId: string) => {
  const allowed = await canManageRestaurantMembers(actorUserId, restaurantId);
  if (!allowed) {
    throw new Error(MEMBER_ERRORS.FORBIDDEN);
  }
  const restaurant = await findRestaurantById(restaurantId);
  if (!restaurant || restaurant.deletedAt) {
    throw new Error(MEMBER_ERRORS.RESTAURANT_NOT_FOUND);
  }
  return restaurant;
};

export const listRestaurantMembersForView = async (
  restaurantId: string,
): Promise<RestaurantMembersViewDTO> => {
  const restaurant = await findRestaurantById(restaurantId);
  if (!restaurant || restaurant.deletedAt) {
    throw new Error(MEMBER_ERRORS.RESTAURANT_NOT_FOUND);
  }

  const [rows, owner] = await Promise.all([
    findRestaurantMembers(restaurantId),
    findUserById(restaurant.ownerId),
  ]);

  const members: RestaurantMemberDTO[] = rows
    .filter((row) => !row.user.deletedAt)
    .map((row) => ({
      userId: row.userId,
      name: row.user.name,
      phone: row.user.phone,
      email: row.user.email,
      role: row.role,
      globalRole: row.user.role,
      isPrimaryOwner: row.userId === restaurant.ownerId,
      isSuspended: Boolean(row.user.suspendedAt),
      createdAt: row.createdAt.toISOString(),
    }));

  // Ensure the primary owner is always visible even if a legacy row was missed.
  if (owner && !owner.deletedAt && !members.some((m) => m.userId === owner.id)) {
    members.unshift({
      userId: owner.id,
      name: owner.name,
      phone: owner.phone,
      email: owner.email,
      role: "ADMIN",
      globalRole: owner.role,
      isPrimaryOwner: true,
      isSuspended: Boolean(owner.suspendedAt),
      createdAt: restaurant.createdAt.toISOString(),
    });
  }

  return {
    restaurantId: restaurant.id,
    ownerId: restaurant.ownerId,
    members,
  };
};

const resolveOrCreateUser = async (
  input: EnrollMemberInput,
): Promise<{ userId: string; isNewUser: boolean }> => {
  const { phone, email, name } = input;
  if (!phone && !email) {
    throw new Error(MEMBER_ERRORS.USER_REQUIRED);
  }

  const [byPhone, byEmail] = await Promise.all([
    phone ? findUserByPhone(phone) : Promise.resolve(null),
    email ? findUserByEmail(email) : Promise.resolve(null),
  ]);

  if (byPhone && byEmail && byPhone.id !== byEmail.id) {
    throw new Error(MEMBER_ERRORS.OWNER_MISMATCH);
  }

  const existing = byPhone ?? byEmail;
  if (existing) {
    return { userId: existing.id, isNewUser: false };
  }

  const created = await createUser({
    ...(phone ? { phone } : {}),
    ...(email ? { email } : {}),
    name: name ?? null,
    role: "MANAGER",
  });
  return { userId: created.id, isNewUser: true };
};

export const enrollRestaurantMember = async (
  actorUserId: string,
  input: EnrollMemberInput,
): Promise<{ member: RestaurantMemberDTO; isNewUser: boolean }> => {
  const restaurant = await assertCanManage(actorUserId, input.restaurantId);
  const actor = await findUserById(actorUserId);
  const { userId, isNewUser } = await resolveOrCreateUser(input);

  const saved = await upsertRestaurantMember({
    restaurantId: restaurant.id,
    userId,
    role: input.role,
    addedById: actorUserId,
  });

  await createAuditLog({
    restaurantId: restaurant.id,
    actorKind: "MANAGER",
    actorId: actorUserId,
    actorName: actor?.name ?? null,
    action: "RESTAURANT_MEMBER_ENROLLED",
    entityType: "RestaurantMember",
    entityId: saved.id,
    reason: isNewUser ? "Enrolled new user" : "Enrolled existing user",
    metadata: {
      enrolledUserId: userId,
      role: saved.role,
      isNewUser,
    },
  });

  return {
    isNewUser,
    member: {
      userId: saved.userId,
      name: saved.user.name,
      phone: saved.user.phone,
      email: saved.user.email,
      role: saved.role,
      globalRole: saved.user.role,
      isPrimaryOwner: saved.userId === restaurant.ownerId,
      isSuspended: Boolean(saved.user.suspendedAt),
      createdAt: saved.createdAt.toISOString(),
    },
  };
};

export const changeRestaurantMemberRole = async (
  actorUserId: string,
  input: UpdateMemberRoleInput,
): Promise<void> => {
  const restaurant = await assertCanManage(actorUserId, input.restaurantId);
  if (input.userId === restaurant.ownerId && input.role !== "ADMIN") {
    throw new Error(MEMBER_ERRORS.CANNOT_DEMOTE_OWNER);
  }

  const existing = await findRestaurantMember(restaurant.id, input.userId);
  if (!existing) {
    throw new Error(MEMBER_ERRORS.MEMBER_NOT_FOUND);
  }

  const actor = await findUserById(actorUserId);
  await updateRestaurantMemberRole(restaurant.id, input.userId, input.role);

  await createAuditLog({
    restaurantId: restaurant.id,
    actorKind: "MANAGER",
    actorId: actorUserId,
    actorName: actor?.name ?? null,
    action: "RESTAURANT_MEMBER_ROLE_UPDATED",
    entityType: "RestaurantMember",
    entityId: existing.id,
    reason: `Role changed to ${input.role}`,
    metadata: {
      targetUserId: input.userId,
      previousRole: existing.role,
      nextRole: input.role,
    },
  });
};

export const removeRestaurantMember = async (
  actorUserId: string,
  input: RemoveMemberInput,
): Promise<void> => {
  const restaurant = await assertCanManage(actorUserId, input.restaurantId);
  if (input.userId === restaurant.ownerId) {
    throw new Error(MEMBER_ERRORS.CANNOT_REMOVE_OWNER);
  }

  const existing = await findRestaurantMember(restaurant.id, input.userId);
  if (!existing) {
    throw new Error(MEMBER_ERRORS.MEMBER_NOT_FOUND);
  }

  const actor = await findUserById(actorUserId);
  await deleteRestaurantMember(restaurant.id, input.userId);

  await createAuditLog({
    restaurantId: restaurant.id,
    actorKind: "MANAGER",
    actorId: actorUserId,
    actorName: actor?.name ?? null,
    action: "RESTAURANT_MEMBER_REMOVED",
    entityType: "RestaurantMember",
    entityId: existing.id,
    reason: "Removed user from restaurant",
    metadata: {
      removedUserId: input.userId,
      removedRole: existing.role,
    },
  });
};
