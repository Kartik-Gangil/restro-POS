import { NextResponse, type NextRequest } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import {
  formatReportsCsv,
  getReportsSummary,
  type ReportExportType,
} from "@/services/reports.service";

const VALID_TYPES = new Set<ReportExportType>([
  "sales",
  "items",
  "gst",
  "voids",
]);

export async function GET(request: NextRequest) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const { searchParams } = request.nextUrl;
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const rawType = searchParams.get("type") ?? "sales";
  const exportType: ReportExportType = VALID_TYPES.has(
    rawType as ReportExportType,
  )
    ? (rawType as ReportExportType)
    : "sales";

  const report = await getReportsSummary(ctx.restaurantId, from, to);
  const csv = formatReportsCsv(report, exportType);
  const filename = `restro-${exportType}-${report.range.from}-to-${report.range.to}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
