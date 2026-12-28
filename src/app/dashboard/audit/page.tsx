import { AuditView } from "@/components/audit/audit-view";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getManagerContextOrNull } from "@/lib/manager-auth";
import { prisma } from "@/lib/prisma";
import { listAuditLogs } from "@/services/audit.service";

export default async function AuditPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly action?: string }>;
}) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return (
      <div className="flex flex-col gap-6 p-4 lg:p-6">
        <PageHeader
          title="Audit Log & User Rights"
          description="Track voids, discounts, bill settlements, and staff permission boundaries."
        />
        <EmptyState
          title="No restaurant yet"
          description="Ask an admin to onboard your restaurant, then come back to view audit logs."
        />
      </div>
    );
  }

  const params = await searchParams;
  const activeAction = params.action?.trim() ?? "";

  const [logs, staff] = await Promise.all([
    listAuditLogs(ctx.restaurantId, {
      action: activeAction || undefined,
      limit: 150,
    }),
    prisma.staff.findMany({
      where: { restaurantId: ctx.restaurantId, deletedAt: null },
      orderBy: [{ role: "asc" }, { name: "asc" }],
      select: {
        id: true,
        employeeCode: true,
        name: true,
        role: true,
        status: true,
        canVoidOrders: true,
        canApplyDiscount: true,
        maxDiscountPct: true,
        canSettleBills: true,
        canViewReports: true,
      },
    }),
  ]);

  const staffRights = staff.map((s) => ({
    id: s.id,
    employeeCode: s.employeeCode,
    name: s.name,
    role: s.role,
    status: s.status,
    canVoidOrders: s.canVoidOrders,
    canApplyDiscount: s.canApplyDiscount,
    maxDiscountPct: Number(s.maxDiscountPct),
    canSettleBills: s.canSettleBills,
    canViewReports: s.canViewReports,
  }));

  return (
    <AuditView
      logs={logs}
      activeAction={activeAction}
      staffRights={staffRights}
    />
  );
}
