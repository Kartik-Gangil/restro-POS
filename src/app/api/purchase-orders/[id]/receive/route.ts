import { NextResponse } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import { receivePurchaseOrder } from "@/services/supplier.service";

export async function POST(
  _req: Request,
  context: { readonly params: Promise<{ readonly id: string }> },
) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  try {
    const po = await receivePurchaseOrder(ctx.restaurantId, id, ctx.userId);
    return NextResponse.json({ purchaseOrder: po });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to receive PO";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
