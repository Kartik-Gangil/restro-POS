"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DownloadIcon } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ReportsSummaryDTO } from "@/services/reports.service";

const inr = (n: number): string =>
  `₹${n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const todayIstStr = (): string => {
  const shifted = new Date(Date.now() + 330 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const shiftIstDays = (daysAgo: number): string => {
  const shifted = new Date(Date.now() + 330 * 60 * 1000 - daysAgo * 86_400_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const monthStartIstStr = (): string => {
  const shifted = new Date(Date.now() + 330 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
};

export function ReportsView({
  report,
}: {
  readonly report: ReportsSummaryDTO;
}) {
  const router = useRouter();
  const [from, setFrom] = useState(report.range.from);
  const [to, setTo] = useState(report.range.to);

  const applyRange = (nextFrom: string, nextTo: string) => {
    setFrom(nextFrom);
    setTo(nextTo);
    router.push(`/dashboard/reports?from=${nextFrom}&to=${nextTo}`);
  };

  const exportUrl = (type: "sales" | "items" | "gst" | "voids"): string =>
    `/api/reports/export?from=${report.range.from}&to=${report.range.to}&type=${type}`;

  const { summary } = report;

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <PageHeader
        title="Reports & Day-End Summary"
        description={`IST range: ${report.range.from} to ${report.range.to}`}
      />

      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-4 pt-6">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              From
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              To
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground"
              />
            </label>
            <Button size="sm" onClick={() => applyRange(from, to)}>
              Apply
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => applyRange(todayIstStr(), todayIstStr())}
            >
              Today
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => applyRange(shiftIstDays(1), shiftIstDays(1))}
            >
              Yesterday
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => applyRange(shiftIstDays(6), todayIstStr())}
            >
              Last 7 days
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => applyRange(monthStartIstStr(), todayIstStr())}
            >
              This month
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <a href={exportUrl("sales")}>
          <Button size="sm" variant="secondary">
            <DownloadIcon className="mr-1.5 size-4" />
            Sales CSV
          </Button>
        </a>
        <a href={exportUrl("items")}>
          <Button size="sm" variant="secondary">
            <DownloadIcon className="mr-1.5 size-4" />
            Items CSV
          </Button>
        </a>
        <a href={exportUrl("gst")}>
          <Button size="sm" variant="secondary">
            <DownloadIcon className="mr-1.5 size-4" />
            GST CSV
          </Button>
        </a>
        <a href={exportUrl("voids")}>
          <Button size="sm" variant="secondary">
            <DownloadIcon className="mr-1.5 size-4" />
            Voids CSV
          </Button>
        </a>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Net Sales (Grand Total)</CardDescription>
            <CardTitle className="text-2xl">{inr(summary.grandTotal)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {summary.ordersCount} settled orders · AOV {inr(summary.aov)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total GST Collected</CardDescription>
            <CardTitle className="text-2xl">{inr(summary.taxTotal)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            CGST {inr(summary.cgst)} · SGST {inr(summary.sgst)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Discounts &amp; Comps</CardDescription>
            <CardTitle className="text-2xl">
              {inr(summary.discountTotal + summary.compTotal)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Discount {inr(summary.discountTotal)} · Comp {inr(summary.compTotal)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Voided Orders</CardDescription>
            <CardTitle className="text-2xl">{summary.voidedCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Delivery fees {inr(summary.deliveryFeeTotal)} · Round-off{" "}
            {inr(summary.roundOffTotal)}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment Mix</CardTitle>
            <CardDescription>Expected drawer &amp; digital totals</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2">Mode</th>
                    <th className="py-2 text-right">Txns</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {report.paymentMix.map((row) => (
                    <tr key={row.mode} className="border-b last:border-0">
                      <td className="py-2 font-medium">{row.mode}</td>
                      <td className="py-2 text-right">{row.count}</td>
                      <td className="py-2 text-right">{inr(row.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Order Type Breakdown</CardTitle>
            <CardDescription>Dine-in vs Takeaway vs Delivery</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2">Type</th>
                    <th className="py-2 text-right">Orders</th>
                    <th className="py-2 text-right">Sales</th>
                  </tr>
                </thead>
                <tbody>
                  {report.orderTypeBreakdown.map((row) => (
                    <tr key={row.type} className="border-b last:border-0">
                      <td className="py-2 font-medium">{row.type}</td>
                      <td className="py-2 text-right">{row.orders}</td>
                      <td className="py-2 text-right">{inr(row.sales)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">GST Slab Breakdown</CardTitle>
          <CardDescription>CA-ready tax summary (CGST/SGST split)</CardDescription>
        </CardHeader>
        <CardContent>
          {report.gstBreakdown.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No settled items in this date range.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2">Kind</th>
                    <th className="py-2 text-right">Rate</th>
                    <th className="py-2 text-right">Taxable</th>
                    <th className="py-2 text-right">CGST</th>
                    <th className="py-2 text-right">SGST</th>
                    <th className="py-2 text-right">Total Tax</th>
                  </tr>
                </thead>
                <tbody>
                  {report.gstBreakdown.map((row) => (
                    <tr
                      key={`${row.taxKind}:${row.taxRate}`}
                      className="border-b last:border-0"
                    >
                      <td className="py-2 font-medium">{row.taxKind}</td>
                      <td className="py-2 text-right">{row.taxRate}%</td>
                      <td className="py-2 text-right">
                        {inr(row.taxableAmount)}
                      </td>
                      <td className="py-2 text-right">{inr(row.cgst)}</td>
                      <td className="py-2 text-right">{inr(row.sgst)}</td>
                      <td className="py-2 text-right">{inr(row.taxAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top Selling Items</CardTitle>
            <CardDescription>Sorted by revenue (top 50)</CardDescription>
          </CardHeader>
          <CardContent>
            {report.topItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">No items sold.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2">Item</th>
                      <th className="py-2 text-right">Qty</th>
                      <th className="py-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.topItems.map((row) => (
                      <tr key={row.name} className="border-b last:border-0">
                        <td className="py-2 font-medium">{row.name}</td>
                        <td className="py-2 text-right">{row.quantity}</td>
                        <td className="py-2 text-right">{inr(row.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daily Sales Summary</CardTitle>
            <CardDescription>Day-by-day totals (IST)</CardDescription>
          </CardHeader>
          <CardContent>
            {report.dailyBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No settled orders in this range.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2">Date</th>
                      <th className="py-2 text-right">Orders</th>
                      <th className="py-2 text-right">Tax</th>
                      <th className="py-2 text-right">Net Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.dailyBreakdown.map((row) => (
                      <tr key={row.date} className="border-b last:border-0">
                        <td className="py-2 font-medium">{row.date}</td>
                        <td className="py-2 text-right">{row.orders}</td>
                        <td className="py-2 text-right">{inr(row.tax)}</td>
                        <td className="py-2 text-right">{inr(row.sales)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Voided Orders Audit</CardTitle>
          <CardDescription>Cancelled bills in this date range</CardDescription>
        </CardHeader>
        <CardContent>
          {report.voidedOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No voided orders in this range.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2">Order</th>
                    <th className="py-2">Type</th>
                    <th className="py-2 text-right">Items</th>
                    <th className="py-2">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {report.voidedOrders.map((row) => (
                    <tr key={row.orderNumber} className="border-b last:border-0">
                      <td className="py-2 font-medium">#{row.orderNumber}</td>
                      <td className="py-2">
                        <Badge variant="secondary">{row.orderType}</Badge>
                      </td>
                      <td className="py-2 text-right">{row.itemCount}</td>
                      <td className="py-2 text-muted-foreground">
                        {row.voidReason ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
