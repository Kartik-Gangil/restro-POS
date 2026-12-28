import { NextRequest, NextResponse } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import { addCoupon, listCoupons } from "@/services/coupon.service";

export async function GET() {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const coupons = await listCoupons(ctx.restaurantId);
  return NextResponse.json({ coupons });
}

export async function POST(req: NextRequest) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as {
    code?: string;
    description?: string | null;
    discountType?: "PERCENT" | "FLAT";
    discountValue?: number;
    minOrderAmount?: number;
    maxDiscount?: number | null;
    usageLimit?: number | null;
    validFrom?: string | null;
    validUntil?: string | null;
  };
  if (!body.code || !body.discountType || !body.discountValue || body.discountValue <= 0) {
    return NextResponse.json(
      { error: "code, discountType, and positive discountValue are required" },
      { status: 400 },
    );
  }
  try {
    const coupon = await addCoupon(ctx.restaurantId, {
      code: body.code,
      description: body.description,
      discountType: body.discountType === "PERCENT" ? "PERCENT" : "FLAT",
      discountValue: Number(body.discountValue),
      minOrderAmount: body.minOrderAmount != null ? Number(body.minOrderAmount) : 0,
      maxDiscount: body.maxDiscount != null ? Number(body.maxDiscount) : null,
      usageLimit: body.usageLimit != null ? Number(body.usageLimit) : null,
      validFrom: body.validFrom ?? null,
      validUntil: body.validUntil ?? null,
    });
    return NextResponse.json({ coupon }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create coupon";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
