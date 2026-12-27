import { NextRequest, NextResponse } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import { removeCoupon, setCouponActive } from "@/services/coupon.service";

export async function PATCH(
  req: NextRequest,
  context: { readonly params: Promise<{ readonly id: string }> },
) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const body = (await req.json()) as { isActive?: boolean };
  if (typeof body.isActive !== "boolean") {
    return NextResponse.json({ error: "isActive boolean required" }, { status: 400 });
  }
  try {
    const coupon = await setCouponActive(ctx.restaurantId, id, body.isActive);
    return NextResponse.json({ coupon });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update coupon";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { readonly params: Promise<{ readonly id: string }> },
) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  try {
    await removeCoupon(ctx.restaurantId, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to delete coupon";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
