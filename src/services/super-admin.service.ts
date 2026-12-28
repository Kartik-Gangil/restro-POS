import type { UserRole } from "@/generated/prisma/client";
import {
  fetchAllStaffAcrossPlatform,
  fetchPlatformAuditLogs,
  fetchPlatformOverviewCounts,
  fetchRestaurantAdminDetail,
  fetchRestaurantRevenueBreakdown,
  updatePlatformUserRole,
  updatePlatformUserSuspension,
  updateRestaurantActiveFlag,
} from "@/repositories/super-admin.repository";

const toNum = (val: unknown): number => {
  if (val === null || val === undefined) return 0;
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
};

export interface ModeBreakdownItem {
  readonly label: string;
  readonly orders: number;
  readonly amount: number;
}

export interface PlatformOverviewDTO {
  readonly totalUsers: number;
  readonly suspendedUsers: number;
  readonly totalRestaurants: number;
  readonly activeRestaurants: number;
  readonly totalStaff: number;
  readonly activeStaff: number;
  readonly totalOrders: number;
  readonly completedOrders: number;
  readonly voidOrders: number;
  readonly totalRevenue: number;
  readonly totalGst: number;
  readonly totalDiscount: number;
  readonly revenue30d: number;
  readonly orders30d: number;
  readonly avgOrderValue: number;
  readonly paymentMix: readonly ModeBreakdownItem[];
  readonly orderTypes: readonly ModeBreakdownItem[];
}

export interface RestaurantRevenueRowDTO {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly city: string | null;
  readonly country: string | null;
  readonly isActive: boolean;
  readonly ownerName: string | null;
  readonly ownerContact: string | null;
  readonly staffCount: number;
  readonly totalOrders: number;
  readonly totalRevenue: number;
  readonly totalGst: number;
  readonly revenue30d: number;
  readonly orders30d: number;
  readonly avgOrderValue: number;
  readonly lastOrderAt: string | null;
}

export const getPlatformOverview = async (): Promise<PlatformOverviewDTO> => {
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const raw = await fetchPlatformOverviewCounts(since30d);

  const totalRevenue = toNum(raw.revenueAgg._sum.grandTotal);
  const totalGst = toNum(raw.revenueAgg._sum.taxTotal);
  const totalDiscount = toNum(raw.revenueAgg._sum.discountTotal);
  const revenue30d = toNum(raw.revenue30dAgg._sum.grandTotal);
  const orders30d = raw.revenue30dAgg._count._all;

  return {
    totalUsers: raw.totalUsers,
    suspendedUsers: raw.suspendedUsers,
    totalRestaurants: raw.totalRestaurants,
    activeRestaurants: raw.activeRestaurants,
    totalStaff: raw.totalStaff,
    activeStaff: raw.activeStaff,
    totalOrders: raw.totalOrders,
    completedOrders: raw.completedOrders,
    voidOrders: raw.voidOrders,
    totalRevenue,
    totalGst,
    totalDiscount,
    revenue30d,
    orders30d,
    avgOrderValue:
      raw.completedOrders > 0 ? totalRevenue / raw.completedOrders : 0,
    paymentMix: raw.paymentGroups.map((g) => ({
      label: g.mode,
      orders: g._count._all,
      amount: toNum(g._sum.amount),
    })),
    orderTypes: raw.orderTypeGroups.map((g) => ({
      label: g.orderType,
      orders: g._count._all,
      amount: toNum(g._sum.grandTotal),
    })),
  };
};

export const getRestaurantRevenueLeaderboard = async (): Promise<
  RestaurantRevenueRowDTO[]
> => {
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const { restaurants, allTimeGroups, last30dGroups, staffGroups } =
    await fetchRestaurantRevenueBreakdown(since30d);

  const allTimeMap = new Map(allTimeGroups.map((g) => [g.restaurantId, g]));
  const last30dMap = new Map(last30dGroups.map((g) => [g.restaurantId, g]));
  const staffMap = new Map(staffGroups.map((g) => [g.restaurantId, g._count._all]));

  const rows: RestaurantRevenueRowDTO[] = restaurants.map((r) => {
    const all = allTimeMap.get(r.id);
    const recent = last30dMap.get(r.id);
    const totalOrders = all?._count._all ?? 0;
    const totalRevenue = toNum(all?._sum.grandTotal);
    const lastDate = all?._max.createdAt;

    return {
      id: r.id,
      name: r.name,
      slug: r.slug,
      city: r.city,
      country: r.country,
      isActive: r.isActive,
      ownerName: r.owner.name,
      ownerContact: r.owner.email ?? r.owner.phone,
      staffCount: staffMap.get(r.id) ?? 0,
      totalOrders,
      totalRevenue,
      totalGst: toNum(all?._sum.taxTotal),
      revenue30d: toNum(recent?._sum.grandTotal),
      orders30d: recent?._count._all ?? 0,
      avgOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
      lastOrderAt: lastDate ? lastDate.toISOString() : null,
    };
  });

  return rows.sort((a, b) => b.totalRevenue - a.totalRevenue);
};

export const getRestaurantAdminDetail = async (restaurantId: string) => {
  const raw = await fetchRestaurantAdminDetail(restaurantId);
  if (!raw) return null;

  const totalRevenue = toNum(raw.allTimeAgg._sum.grandTotal);
  const totalOrders = raw.allTimeAgg._count._all;

  return {
    restaurant: {
      ...raw.restaurant,
      createdAt: raw.restaurant.createdAt.toISOString(),
      owner: {
        ...raw.restaurant.owner,
        suspendedAt: raw.restaurant.owner.suspendedAt?.toISOString() ?? null,
      },
    },
    stats: {
      totalOrders,
      totalRevenue,
      totalGst: toNum(raw.allTimeAgg._sum.taxTotal),
      totalDiscount: toNum(raw.allTimeAgg._sum.discountTotal),
      revenue30d: toNum(raw.last30dAgg._sum.grandTotal),
      orders30d: raw.last30dAgg._count._all,
      voidCount: raw.voidCount,
      avgOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
      expiringSoonCount: raw.expiringSoonCount,
    },
    paymentMix: raw.paymentGroups.map((g) => ({
      label: g.mode,
      orders: g._count._all,
      amount: toNum(g._sum.amount),
    })),
    staff: raw.staffList.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      role: s.role,
      phone: s.phone,
      status: s.status,
      canVoidOrders: s.canVoidOrders,
      canApplyDiscount: s.canApplyDiscount,
      maxDiscountPct: toNum(s.maxDiscountPct),
      canSettleBills: s.canSettleBills,
      canViewReports: s.canViewReports,
    })),
    deliveryPartners: raw.deliveryPartners,
    recentOrders: raw.recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      orderType: o.orderType,
      status: o.status,
      grandTotal: toNum(o.grandTotal),
      createdAt: o.createdAt.toISOString(),
    })),
    recentAuditLogs: raw.recentAuditLogs.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    })),
  };
};

export const getAllPlatformStaff = async (restaurantId?: string) => {
  const rows = await fetchAllStaffAcrossPlatform(restaurantId);
  return rows.map((s) => ({
    id: s.id,
    fullName: s.fullName,
    role: s.role,
    phone: s.phone,
    status: s.status,
    canVoidOrders: s.canVoidOrders,
    canApplyDiscount: s.canApplyDiscount,
    maxDiscountPct: toNum(s.maxDiscountPct),
    canSettleBills: s.canSettleBills,
    canViewReports: s.canViewReports,
    restaurantId: s.restaurant.id,
    restaurantName: s.restaurant.name,
  }));
};

export const getPlatformAuditTrail = async (options?: {
  readonly restaurantId?: string;
  readonly action?: string;
  readonly limit?: number;
}) => {
  const rows = await fetchPlatformAuditLogs(options);
  return rows.map((a) => ({
    id: a.id,
    restaurantId: a.restaurant.id,
    restaurantName: a.restaurant.name,
    actorKind: a.actorKind,
    actorName: a.actorName,
    action: a.action,
    entityType: a.entityType,
    entityId: a.entityId,
    reason: a.reason,
    createdAt: a.createdAt.toISOString(),
  }));
};

export const setRestaurantActiveStatus = (
  restaurantId: string,
  isActive: boolean,
) => updateRestaurantActiveFlag(restaurantId, isActive);

export const changeUserRole = (
  actorUserId: string,
  targetUserId: string,
  role: UserRole,
) => {
  if (actorUserId === targetUserId && role !== "SUPER_ADMIN") {
    throw new Error("CANNOT_DEMOTE_SELF");
  }
  return updatePlatformUserRole(targetUserId, role);
};

export const setUserSuspendedStatus = (
  actorUserId: string,
  targetUserId: string,
  suspended: boolean,
) => {
  if (actorUserId === targetUserId && suspended) {
    throw new Error("CANNOT_SUSPEND_SELF");
  }
  return updatePlatformUserSuspension(targetUserId, suspended);
};

const csvEscape = (value: string | number | null): string => {
  const str = value === null ? "" : String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const buildPlatformRevenueCsv = (
  rows: readonly RestaurantRevenueRowDTO[],
): string => {
  const header = [
    "Restaurant",
    "Slug",
    "City",
    "Active",
    "Owner",
    "Contact",
    "Staff",
    "Total Orders",
    "Total Revenue (INR)",
    "Total GST (INR)",
    "Last 30d Orders",
    "Last 30d Revenue (INR)",
    "Avg Order Value (INR)",
    "Last Order At",
  ].join(",");

  const body = rows.map((r) =>
    [
      r.name,
      r.slug,
      r.city,
      r.isActive ? "Yes" : "No",
      r.ownerName,
      r.ownerContact,
      r.staffCount,
      r.totalOrders,
      r.totalRevenue.toFixed(2),
      r.totalGst.toFixed(2),
      r.orders30d,
      r.revenue30d.toFixed(2),
      r.avgOrderValue.toFixed(2),
      r.lastOrderAt,
    ]
      .map(csvEscape)
      .join(","),
  );

  return [header, ...body].join("\n");
};
