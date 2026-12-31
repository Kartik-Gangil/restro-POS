"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DownloadIcon } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { TallyExportSummary } from "@/services/tally-export.service";

const inr = (n: number): string =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function AccountingView({
  summary,
}: {
  readonly summary: TallyExportSummary;
}) {
  const router = useRouter();
  const [from, setFrom] = useState(summary.from);
  const [to, setTo] = useState(summary.to);

  const applyRange = () => {
    router.push(`/dashboard/accounting?from=${from}&to=${to}`);
  };

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <PageHeader
        title="Accounting & Tally Export"
        description="Download Tally Prime compatible Sales Voucher XML and CA-ready GST Sales Register CSV."
      />

      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-4 pt-6">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              From (IST)
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              To (IST)
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground"
              />
            </label>
            <Button size="sm" onClick={applyRange}>
              Apply
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            <a href={`/api/reports/tally?from=${summary.from}&to=${summary.to}&format=xml`}>
              <Button size="sm">
                <DownloadIcon className="mr-1.5 size-4" />
                Download Tally XML
              </Button>
            </a>
            <a href={`/api/reports/tally?from=${summary.from}&to=${summary.to}&format=csv`}>
              <Button size="sm" variant="secondary">
                <DownloadIcon className="mr-1.5 size-4" />
                GST Sales Register CSV
              </Button>
            </a>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sales Vouchers</CardDescription>
            <CardTitle className="text-2xl">{summary.vouchersCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {summary.from} to {summary.to}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Taxable Value</CardDescription>
            <CardTitle className="text-2xl">{inr(summary.taxableTotal)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Discounts {inr(summary.discountTotal)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Output GST (CGST + SGST)</CardDescription>
            <CardTitle className="text-2xl">
              {inr(summary.cgstTotal + summary.sgstTotal)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            CGST {inr(summary.cgstTotal)} · SGST {inr(summary.sgstTotal)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Net Voucher Total</CardDescription>
            <CardTitle className="text-2xl">{inr(summary.grandTotal)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Ledger mapping: Cash / UPI Bank / Card Bank
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
