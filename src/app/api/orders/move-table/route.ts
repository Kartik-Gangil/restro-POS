import { NextRequest, NextResponse } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import { moveOrderTable } from "@/services/table-ops.service";

export async function POST(req: NextRequest) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as { orderId?: string; targetTableId?: string };
  if (!body.orderId || !body.targetTableId) {
    return NextResponse.json(
      { error: "orderId and targetTableId are required" },
      { status: 400 },
    );
  }
  try {
    const order = await moveOrderTable(
      { restaurantId: ctx.restaurantId, userId: ctx.userId },
      { orderId: body.orderId, targetTableId: body.targetTableId },
    );
    return NextResponse.json({ order });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to move table";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
