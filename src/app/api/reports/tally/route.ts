import { NextRequest, NextResponse } from "next/server";

import { getManagerContextOrNull } from "@/lib/manager-auth";
import {
  buildSalesRegisterCsv,
  buildTallyXml,
  loadSettledOrdersForExport,
} from "@/services/tally-export.service";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const todayIstStr = (): string => {
  const shifted = new Date(Date.now() + 330 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export async function GET(req: NextRequest) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const fallback = todayIstStr();
  const fromParam = req.nextUrl.searchParams.get("from") ?? fallback;
  const toParam = req.nextUrl.searchParams.get("to") ?? fallback;
  const from = ISO_DATE_RE.test(fromParam) ? fromParam : fallback;
  const to = ISO_DATE_RE.test(toParam) ? toParam : fallback;
  const format = req.nextUrl.searchParams.get("format") === "csv" ? "csv" : "xml";

  const orders = await loadSettledOrdersForExport(ctx.restaurantId, from, to);

  if (format === "xml") {
    const xml = buildTallyXml(orders);
    return new NextResponse(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="tally-sales-${from}-to-${to}.xml"`,
      },
    });
  }

  const csv = buildSalesRegisterCsv(orders);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="gst-sales-register-${from}-to-${to}.csv"`,
    },
  });
}
