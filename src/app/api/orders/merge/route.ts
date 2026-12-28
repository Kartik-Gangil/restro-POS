import { NextRequest, NextResponse } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import { mergeOrders } from "@/services/table-ops.service";

export async function POST(req: NextRequest) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as { sourceOrderId?: string; targetOrderId?: string };
  if (!body.sourceOrderId || !body.targetOrderId) {
    return NextResponse.json(
      { error: "sourceOrderId and targetOrderId are required" },
      { status: 400 },
    );
  }
  try {
    const order = await mergeOrders(
      { restaurantId: ctx.restaurantId, userId: ctx.userId },
      { sourceOrderId: body.sourceOrderId, targetOrderId: body.targetOrderId },
    );
    return NextResponse.json({ order });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to merge orders";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
