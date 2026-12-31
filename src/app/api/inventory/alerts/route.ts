import { NextRequest, NextResponse } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import { listExpiryAndLowStockAlerts } from "@/services/supplier.service";

export async function GET(req: NextRequest) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const daysParam = req.nextUrl.searchParams.get("days");
  const days = daysParam ? Number(daysParam) : 7;
  const alerts = await listExpiryAndLowStockAlerts(
    ctx.restaurantId,
    Number.isFinite(days) && days > 0 ? Math.min(days, 90) : 7,
  );
  return NextResponse.json({ alerts });
}
