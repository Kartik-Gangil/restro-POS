import { AccountingView } from "@/components/accounting/accounting-view";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getManagerContextOrNull } from "@/lib/manager-auth";
import {
  loadSettledOrdersForExport,
  summarizeForTally,
} from "@/services/tally-export.service";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const monthStartIstStr = (): string => {
  const shifted = new Date(Date.now() + 330 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
};

const todayIstStr = (): string => {
  const shifted = new Date(Date.now() + 330 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export default async function AccountingPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly from?: string; readonly to?: string }>;
}) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return (
      <div className="flex flex-col gap-6 p-4 lg:p-6">
        <PageHeader
          title="Accounting & Tally Export"
          description="Download Tally Prime compatible Sales Voucher XML and CA-ready GST Sales Register CSV."
        />
        <EmptyState
          title="No restaurant yet"
          description="Ask an admin to onboard your restaurant, then come back to export vouchers."
        />
      </div>
    );
  }
  const params = await searchParams;
  const from = params.from && ISO_DATE_RE.test(params.from) ? params.from : monthStartIstStr();
  const to = params.to && ISO_DATE_RE.test(params.to) ? params.to : todayIstStr();
  const orders = await loadSettledOrdersForExport(ctx.restaurantId, from, to);
  const summary = summarizeForTally(orders, from, to);
  return <AccountingView summary={summary} />;
}
