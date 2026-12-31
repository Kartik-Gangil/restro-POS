import type { Coupon } from "@/generated/prisma/client";
import {
  createCoupon,
  deleteCouponById,
  findCouponByCode,
  findCouponById,
  findCouponsByRestaurant,
  updateCouponActive,
} from "@/repositories/coupon.repository";

export const COUPON_NOT_FOUND = "COUPON_NOT_FOUND";
export const COUPON_FORBIDDEN = "COUPON_FORBIDDEN";

export interface CouponDTO {
  readonly id: string;
  readonly code: string;
  readonly description: string | null;
  readonly discountType: "PERCENT" | "FLAT";
  readonly discountValue: number;
  readonly minOrderAmount: number;
  readonly maxDiscount: number | null;
  readonly usageLimit: number | null;
  readonly usedCount: number;
  readonly validFrom: string | null;
  readonly validUntil: string | null;
  readonly isActive: boolean;
  readonly createdAt: string;
}

const mapCoupon = (c: Coupon): CouponDTO => ({
  id: c.id,
  code: c.code,
  description: c.description,
  discountType: c.discountType === "PERCENT" ? "PERCENT" : "FLAT",
  discountValue: Number(c.discountValue),
  minOrderAmount: Number(c.minOrderAmount),
  maxDiscount: c.maxDiscount != null ? Number(c.maxDiscount) : null,
  usageLimit: c.usageLimit,
  usedCount: c.usedCount,
  validFrom: c.validFrom ? c.validFrom.toISOString() : null,
  validUntil: c.validUntil ? c.validUntil.toISOString() : null,
  isActive: c.isActive,
  createdAt: c.createdAt.toISOString(),
});

export const listCoupons = async (
  restaurantId: string,
): Promise<CouponDTO[]> =>
  (await findCouponsByRestaurant(restaurantId)).map(mapCoupon);

export interface AddCouponInput {
  readonly code: string;
  readonly description?: string | null;
  readonly discountType: "PERCENT" | "FLAT";
  readonly discountValue: number;
  readonly minOrderAmount?: number;
  readonly maxDiscount?: number | null;
  readonly usageLimit?: number | null;
  readonly validFrom?: string | null;
  readonly validUntil?: string | null;
}

export const addCoupon = async (
  restaurantId: string,
  input: AddCouponInput,
): Promise<CouponDTO> => {
  const created = await createCoupon({
    restaurantId,
    code: input.code,
    description: input.description?.trim() || null,
    discountType: input.discountType,
    discountValue: input.discountValue,
    minOrderAmount: Math.max(input.minOrderAmount ?? 0, 0),
    maxDiscount: input.maxDiscount != null ? Math.max(input.maxDiscount, 0) : null,
    usageLimit: input.usageLimit != null ? Math.max(input.usageLimit, 1) : null,
    validFrom: input.validFrom ? new Date(input.validFrom) : null,
    validUntil: input.validUntil ? new Date(input.validUntil) : null,
    isActive: true,
  });
  return mapCoupon(created);
};

export const setCouponActive = async (
  restaurantId: string,
  id: string,
  isActive: boolean,
): Promise<CouponDTO> => {
  const existing = await findCouponById(id);
  if (!existing) throw new Error(COUPON_NOT_FOUND);
  if (existing.restaurantId !== restaurantId) throw new Error(COUPON_FORBIDDEN);
  return mapCoupon(await updateCouponActive(id, isActive));
};

export const removeCoupon = async (
  restaurantId: string,
  id: string,
): Promise<void> => {
  const existing = await findCouponById(id);
  if (!existing) throw new Error(COUPON_NOT_FOUND);
  if (existing.restaurantId !== restaurantId) throw new Error(COUPON_FORBIDDEN);
  await deleteCouponById(id);
};

export interface CouponValidationResult {
  readonly valid: boolean;
  readonly discountAmount: number;
  readonly reason?: string;
  readonly coupon?: CouponDTO;
}

export const validateCouponForSubtotal = async (
  restaurantId: string,
  code: string,
  subtotal: number,
): Promise<CouponValidationResult> => {
  const normalized = code.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, discountAmount: 0, reason: "Coupon code is required." };
  }
  const coupon = await findCouponByCode(restaurantId, normalized);
  if (!coupon || !coupon.isActive) {
    return { valid: false, discountAmount: 0, reason: "Invalid or inactive coupon." };
  }
  const now = new Date();
  if (coupon.validFrom && now < coupon.validFrom) {
    return { valid: false, discountAmount: 0, reason: "Coupon is not active yet." };
  }
  if (coupon.validUntil && now > coupon.validUntil) {
    return { valid: false, discountAmount: 0, reason: "Coupon has expired." };
  }
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discountAmount: 0, reason: "Coupon usage limit reached." };
  }
  const minAmt = Number(coupon.minOrderAmount);
  if (subtotal < minAmt) {
    return {
      valid: false,
      discountAmount: 0,
      reason: `Minimum order ₹${minAmt.toFixed(2)} required.`,
    };
  }
  const val = Number(coupon.discountValue);
  let rawDiscount = coupon.discountType === "PERCENT" ? (subtotal * val) / 100 : val;
  if (coupon.maxDiscount != null) {
    rawDiscount = Math.min(rawDiscount, Number(coupon.maxDiscount));
  }
  const discountAmount = Math.round(Math.min(rawDiscount, subtotal) * 100) / 100;
  return { valid: true, discountAmount, coupon: mapCoupon(coupon) };
};
