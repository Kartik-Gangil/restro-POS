import { NextRequest, NextResponse } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import {
  createPurchaseOrder,
  listPurchaseOrders,
} from "@/services/supplier.service";

export async function GET() {
  const ctx = await getManagerContextOrNull();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({
    purchaseOrders: await listPurchaseOrders(ctx.restaurantId),
  });
}

export async function POST(req: NextRequest) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json()) as {
    supplierId?: string;
    notes?: string | null;
    expectedDate?: string | null;
    items?: { stockItemId: string; quantity: number; unitCost: number }[];
  };
  if (!body.supplierId || !Array.isArray(body.items) || body.items.length === 0) {
    return NextResponse.json(
      { error: "supplierId and at least one item are required" },
      { status: 400 },
    );
  }
  try {
    const po = await createPurchaseOrder(ctx.restaurantId, {
      supplierId: body.supplierId,
      notes: body.notes,
      expectedDate: body.expectedDate,
      items: body.items,
    });
    return NextResponse.json({ purchaseOrder: po }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create PO";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
