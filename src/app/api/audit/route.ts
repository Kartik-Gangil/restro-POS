import { NextRequest, NextResponse } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import { listAuditLogs } from "@/services/audit.service";

export async function GET(req: NextRequest) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const action = req.nextUrl.searchParams.get("action")?.trim() || undefined;
  const limitParam = req.nextUrl.searchParams.get("limit");
  const limit = limitParam ? Number(limitParam) : 100;
  const safeLimit = Number.isFinite(limit) ? limit : 100;

  const logs = await listAuditLogs(ctx.restaurantId, {
    action,
    limit: safeLimit,
  });

  return NextResponse.json({ logs });
}
