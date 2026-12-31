import { ReportsView } from "@/components/reports/reports-view";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getManagerContextOrNull } from "@/lib/manager-auth";
import { getReportsSummary } from "@/services/reports.service";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return (
      <div className="flex flex-col gap-6 p-4 lg:p-6">
        <PageHeader
          title="Reports"
          description="Day-End summary, GST breakdown, payment mix, and CSV exports."
        />
        <EmptyState
          title="No restaurant yet"
          description="Ask an admin to onboard your restaurant to view reports."
        />
      </div>
    );
  }

  const sp = await searchParams;
  const report = await getReportsSummary(ctx.restaurantId, sp.from, sp.to);

  return <ReportsView report={report} />;
}
