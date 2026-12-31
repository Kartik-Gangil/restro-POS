import { NextResponse } from "next/server";

import { getAdminContextOrNull, isSuperAdmin } from "@/lib/admin-auth";
import {
  buildPlatformRevenueCsv,
  getRestaurantRevenueLeaderboard,
} from "@/services/super-admin.service";

export async function GET() {
  const ctx = await getAdminContextOrNull();
  if (!ctx || !isSuperAdmin(ctx.role)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const rows = await getRestaurantRevenueLeaderboard();
  const csv = buildPlatformRevenueCsv(rows);
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="platform-revenue-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
