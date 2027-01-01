import type { Restaurant, UserRole } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export interface RestaurantMemberWithUser {
  readonly id: string;
  readonly restaurantId: string;
  readonly userId: string;
  readonly role: UserRole;
  readonly addedById: string | null;
  readonly createdAt: Date;
  readonly user: {
    readonly id: string;
    readonly name: string | null;
    readonly phone: string | null;
    readonly email: string | null;
    readonly role: UserRole;
    readonly suspendedAt: Date | null;
    readonly deletedAt: Date | null;
  };
}

export const findRestaurantMembers = (
  restaurantId: string,
): Promise<RestaurantMemberWithUser[]> =>
  prisma.restaurantMember.findMany({
    where: { restaurantId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          role: true,
          suspendedAt: true,
          deletedAt: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

export const findRestaurantMember = (restaurantId: string, userId: string) =>
  prisma.restaurantMember.findUnique({
    where: { restaurantId_userId: { restaurantId, userId } },
  });

export const findFirstRestaurantByMember = async (
  userId: string,
): Promise<Restaurant | null> => {
  const membership = await prisma.restaurantMember.findFirst({
    where: {
      userId,
      restaurant: { deletedAt: null },
    },
    include: { restaurant: true },
    orderBy: { createdAt: "asc" },
  });
  return membership?.restaurant ?? null;
};

export const upsertRestaurantMember = (data: {
  readonly restaurantId: string;
  readonly userId: string;
  readonly role: "MANAGER" | "ADMIN";
  readonly addedById: string | null;
}) =>
  prisma.restaurantMember.upsert({
    where: {
      restaurantId_userId: {
        restaurantId: data.restaurantId,
        userId: data.userId,
      },
    },
    create: {
      restaurantId: data.restaurantId,
      userId: data.userId,
      role: data.role,
      addedById: data.addedById,
    },
    update: {
      role: data.role,
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          role: true,
          suspendedAt: true,
          deletedAt: true,
        },
      },
    },
  });

export const updateRestaurantMemberRole = (
  restaurantId: string,
  userId: string,
  role: "MANAGER" | "ADMIN",
) =>
  prisma.restaurantMember.update({
    where: { restaurantId_userId: { restaurantId, userId } },
    data: { role },
  });

export const deleteRestaurantMember = (restaurantId: string, userId: string) =>
  prisma.restaurantMember.delete({
    where: { restaurantId_userId: { restaurantId, userId } },
  });
