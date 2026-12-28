import type { UserRole } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const fetchPlatformOverviewCounts = async (since30d: Date) => {
  const [
    totalUsers,
    suspendedUsers,
    totalRestaurants,
    activeRestaurants,
    totalStaff,
    activeStaff,
    totalOrders,
    completedOrders,
    voidOrders,
    revenueAgg,
    revenue30dAgg,
    paymentGroups,
    orderTypeGroups,
  ] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null, suspendedAt: { not: null } } }),
    prisma.restaurant.count(),
    prisma.restaurant.count({ where: { isActive: true } }),
    prisma.staff.count(),
    prisma.staff.count({ where: { status: "ACTIVE" } }),
    prisma.order.count({ where: { deletedAt: null } }),
    prisma.order.count({ where: { deletedAt: null, status: "COMPLETED" } }),
    prisma.order.count({ where: { deletedAt: null, status: "VOID" } }),
    prisma.order.aggregate({
      where: { deletedAt: null, status: "COMPLETED" },
      _sum: { grandTotal: true, taxTotal: true, discountTotal: true },
    }),
    prisma.order.aggregate({
      where: {
        deletedAt: null,
        status: "COMPLETED",
        createdAt: { gte: since30d },
      },
      _sum: { grandTotal: true },
      _count: { _all: true },
    }),
    prisma.payment.groupBy({
      by: ["mode"],
      where: { status: "CAPTURED" },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.order.groupBy({
      by: ["orderType"],
      where: { deletedAt: null, status: "COMPLETED" },
      _sum: { grandTotal: true },
      _count: { _all: true },
    }),
  ]);

  return {
    totalUsers,
    suspendedUsers,
    totalRestaurants,
    activeRestaurants,
    totalStaff,
    activeStaff,
    totalOrders,
    completedOrders,
    voidOrders,
    revenueAgg,
    revenue30dAgg,
    paymentGroups,
    orderTypeGroups,
  };
};

export const fetchRestaurantRevenueBreakdown = async (since30d: Date) => {
  const [restaurants, allTimeGroups, last30dGroups, staffGroups] =
    await Promise.all([
      prisma.restaurant.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
          city: true,
          country: true,
          isActive: true,
          createdAt: true,
          owner: { select: { id: true, name: true, email: true, phone: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.order.groupBy({
        by: ["restaurantId"],
        where: { deletedAt: null, status: "COMPLETED" },
        _sum: { grandTotal: true, taxTotal: true, discountTotal: true },
        _count: { _all: true },
        _max: { createdAt: true },
      }),
      prisma.order.groupBy({
        by: ["restaurantId"],
        where: {
          deletedAt: null,
          status: "COMPLETED",
          createdAt: { gte: since30d },
        },
        _sum: { grandTotal: true },
        _count: { _all: true },
      }),
      prisma.staff.groupBy({
        by: ["restaurantId"],
        _count: { _all: true },
      }),
    ]);

  return { restaurants, allTimeGroups, last30dGroups, staffGroups };
};

export const fetchRestaurantAdminDetail = async (restaurantId: string) => {
  const now = new Date();
  const in7d = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const since30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    restaurant,
    allTimeAgg,
    last30dAgg,
    voidCount,
    paymentGroups,
    staffList,
    deliveryPartners,
    recentOrders,
    recentAuditLogs,
    expiringSoonCount,
  ] = await Promise.all([
    prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: {
        id: true,
        name: true,
        slug: true,
        username: true,
        city: true,
        country: true,
        isActive: true,
        serviceDelivery: true,
        createdAt: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            suspendedAt: true,
          },
        },
      },
    }),
    prisma.order.aggregate({
      where: { restaurantId, deletedAt: null, status: "COMPLETED" },
      _sum: { grandTotal: true, taxTotal: true, discountTotal: true },
      _count: { _all: true },
    }),
    prisma.order.aggregate({
      where: {
        restaurantId,
        deletedAt: null,
        status: "COMPLETED",
        createdAt: { gte: since30d },
      },
      _sum: { grandTotal: true },
      _count: { _all: true },
    }),
    prisma.order.count({
      where: { restaurantId, deletedAt: null, status: "VOID" },
    }),
    prisma.payment.groupBy({
      by: ["mode"],
      where: { status: "CAPTURED", order: { restaurantId } },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.staff.findMany({
      where: { restaurantId },
      select: {
        id: true,
        fullName: true,
        role: true,
        phone: true,
        status: true,
        canVoidOrders: true,
        canApplyDiscount: true,
        maxDiscountPct: true,
        canSettleBills: true,
        canViewReports: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.deliveryPartner.findMany({
      where: { restaurantId },
      select: {
        id: true,
        name: true,
        phone: true,
        status: true,
        isVerified: true,
        isActive: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.findMany({
      where: { restaurantId, deletedAt: null },
      select: {
        id: true,
        orderNumber: true,
        orderType: true,
        status: true,
        grandTotal: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.auditLog.findMany({
      where: { restaurantId },
      select: {
        id: true,
        actorKind: true,
        actorName: true,
        action: true,
        entityType: true,
        reason: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.stockItem.count({
      where: {
        restaurantId,
        deletedAt: null,
        isActive: true,
        expiryDate: { not: null, lte: in7d },
      },
    }),
  ]);

  if (!restaurant) {
    return null;
  }

  return {
    restaurant,
    allTimeAgg,
    last30dAgg,
    voidCount,
    paymentGroups,
    staffList,
    deliveryPartners,
    recentOrders,
    recentAuditLogs,
    expiringSoonCount,
  };
};

export const fetchAllStaffAcrossPlatform = async (restaurantId?: string) =>
  prisma.staff.findMany({
    where: restaurantId ? { restaurantId } : undefined,
    select: {
      id: true,
      fullName: true,
      role: true,
      phone: true,
      status: true,
      canVoidOrders: true,
      canApplyDiscount: true,
      maxDiscountPct: true,
      canSettleBills: true,
      canViewReports: true,
      restaurant: { select: { id: true, name: true, slug: true } },
    },
    orderBy: [{ restaurantId: "asc" }, { createdAt: "desc" }],
    take: 500,
  });

export const fetchPlatformAuditLogs = async (options?: {
  readonly restaurantId?: string;
  readonly action?: string;
  readonly limit?: number;
}) =>
  prisma.auditLog.findMany({
    where: {
      ...(options?.restaurantId ? { restaurantId: options.restaurantId } : {}),
      ...(options?.action ? { action: options.action } : {}),
    },
    select: {
      id: true,
      actorKind: true,
      actorName: true,
      action: true,
      entityType: true,
      entityId: true,
      reason: true,
      createdAt: true,
      restaurant: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: options?.limit ?? 100,
  });

export const updateRestaurantActiveFlag = (
  restaurantId: string,
  isActive: boolean,
) =>
  prisma.restaurant.update({
    where: { id: restaurantId },
    data: { isActive },
    select: { id: true, isActive: true },
  });

export const updatePlatformUserRole = (userId: string, role: UserRole) =>
  prisma.user.update({
    where: { id: userId },
    data: { role },
    select: { id: true, role: true },
  });

export const updatePlatformUserSuspension = (
  userId: string,
  suspended: boolean,
) =>
  prisma.user.update({
    where: { id: userId },
    data: { suspendedAt: suspended ? new Date() : null },
    select: { id: true, suspendedAt: true },
  });
