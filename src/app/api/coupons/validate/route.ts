import { NextRequest, NextResponse } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import { validateCouponForSubtotal } from "@/services/coupon.service";

export async function POST(req: NextRequest) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as { code?: string; subtotal?: number };
  if (!body.code || typeof body.subtotal !== "number" || body.subtotal < 0) {
    return NextResponse.json(
      { error: "code and non-negative subtotal are required" },
      { status: 400 },
    );
  }
  const result = await validateCouponForSubtotal(
    ctx.restaurantId,
    body.code,
    body.subtotal,
  );
  return NextResponse.json(result);
}
