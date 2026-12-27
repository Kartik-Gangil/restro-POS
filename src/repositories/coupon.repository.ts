import { prisma } from "@/lib/prisma";

export interface CreateCouponData {
  readonly restaurantId: string;
  readonly code: string;
  readonly description: string | null;
  readonly discountType: "PERCENT" | "FLAT";
  readonly discountValue: number;
  readonly minOrderAmount: number;
  readonly maxDiscount: number | null;
  readonly usageLimit: number | null;
  readonly validFrom: Date | null;
  readonly validUntil: Date | null;
  readonly isActive: boolean;
}

export const findCouponsByRestaurant = (restaurantId: string) =>
  prisma.coupon.findMany({
    where: { restaurantId },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

export const findCouponById = (id: string) =>
  prisma.coupon.findUnique({ where: { id } });

export const findCouponByCode = (restaurantId: string, code: string) =>
  prisma.coupon.findUnique({
    where: {
      restaurantId_code: { restaurantId, code: code.trim().toUpperCase() },
    },
  });

export const createCoupon = (data: CreateCouponData) =>
  prisma.coupon.create({
    data: {
      restaurantId: data.restaurantId,
      code: data.code.trim().toUpperCase(),
      description: data.description,
      discountType: data.discountType,
      discountValue: data.discountValue,
      minOrderAmount: data.minOrderAmount,
      maxDiscount: data.maxDiscount,
      usageLimit: data.usageLimit,
      validFrom: data.validFrom,
      validUntil: data.validUntil,
      isActive: data.isActive,
    },
  });

export const updateCouponActive = (id: string, isActive: boolean) =>
  prisma.coupon.update({
    where: { id },
    data: { isActive },
  });

export const deleteCouponById = (id: string) =>
  prisma.coupon.delete({ where: { id } });
