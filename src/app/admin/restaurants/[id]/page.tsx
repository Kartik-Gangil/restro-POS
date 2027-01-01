import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { RestaurantActiveToggle } from "@/components/admin/restaurant-controls";
import { RestaurantMembersPanel } from "@/components/shared/restaurant-members-panel";
import { listRestaurantMembersForView } from "@/services/restaurant-member.service";
import { PageHeader } from "@/components/shared/page-header";
import { isSuperAdmin, requireAdminPage } from "@/lib/admin-auth";
import { cn } from "@/lib/utils";
import { getRestaurantAdminDetail } from "@/services/super-admin.service";

const inr = (n: number): string =>
  `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default async function AdminRestaurantDetailPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [ctx, detail, membersResult] = await Promise.all([
    requireAdminPage(),
    getRestaurantAdminDetail(id),
    listRestaurantMembersForView(id)
      .then((view) => ({ view, error: null as string | null }))
      .catch((err: unknown) => ({
        view: null,
        error: err instanceof Error ? err.message : "Failed to load team members.",
      })),
  ]);
  if (!detail) {
    notFound();
  }

  const { restaurant, stats, paymentMix, staff, deliveryPartners, recentOrders, recentAuditLogs } =
    detail;
  const canEdit = isSuperAdmin(ctx.role);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Link
            href="/admin/restaurants"
            className="text-muted-foreground inline-flex items-center gap-1 text-xs hover:underline"
          >
            <ArrowLeftIcon className="size-3.5" />
            All restaurants
          </Link>
          <PageHeader
            title={restaurant.name}
            description={`/${restaurant.slug} · Owner: ${restaurant.owner.name ?? "—"} (${restaurant.owner.email ?? restaurant.owner.phone ?? "—"})`}
          />
        </div>
        <RestaurantActiveToggle
          restaurantId={restaurant.id}
          isActive={restaurant.isActive}
          canEdit={canEdit}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Total Revenue" value={inr(stats.totalRevenue)} sub={`GST: ${inr(stats.totalGst)}`} />
        <Kpi label="Last 30 Days" value={inr(stats.revenue30d)} sub={`${stats.orders30d} orders`} />
        <Kpi label="Completed Orders" value={String(stats.totalOrders)} sub={`AOV: ${inr(stats.avgOrderValue)} · Void: ${stats.voidCount}`} />
        <Kpi label="Expiring Stock (7d)" value={String(stats.expiringSoonCount)} sub={`${staff.length} staff · ${deliveryPartners.length} riders`} />
      </div>

      {membersResult.view ? (
        <RestaurantMembersPanel
          restaurantId={restaurant.id}
          members={membersResult.view.members}
          canEdit={canEdit}
          scopeLabel="Super Admin scope: enroll new or existing users into this restaurant as Manager or Restaurant Admin."
        />
      ) : (
        <div className="border-destructive/40 bg-destructive/5 text-destructive rounded-lg border p-4 text-sm">
          Could not load Team &amp; Access panel: {membersResult.error}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <div className="border-b px-4 py-3 font-semibold">
          Working Staff ({staff.length})
        </div>
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-4 py-2 text-left font-medium">Name</th>
              <th className="px-4 py-2 text-left font-medium">Role</th>
              <th className="px-4 py-2 text-left font-medium">Phone</th>
              <th className="px-4 py-2 text-left font-medium">Status</th>
              <th className="px-4 py-2 text-left font-medium">Permissions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {staff.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-muted-foreground px-4 py-5 text-center">
                  No staff added for this restaurant yet.
                </td>
              </tr>
            ) : (
              staff.map((s) => (
                <tr key={s.id} className="[&>td]:px-4 [&>td]:py-2.5">
                  <td className="font-medium">{s.name}</td>
                  <td>{s.role}</td>
                  <td className="text-muted-foreground">{s.phone ?? "—"}</td>
                  <td>{s.status}</td>
                  <td className="text-muted-foreground text-xs">
                    {[
                      s.canVoidOrders ? "Void" : null,
                      s.canApplyDiscount ? `Disc ≤${s.maxDiscountPct}%` : null,
                      s.canSettleBills ? "Settle" : null,
                      s.canViewReports ? "Reports" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Basic"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-lg border">
          <div className="border-b px-4 py-3 font-semibold">
            Delivery Partners ({deliveryPartners.length})
          </div>
          {deliveryPartners.length === 0 ? (
            <div className="text-muted-foreground px-4 py-5 text-center text-sm">
              No delivery partners added yet.
            </div>
          ) : (
            <table className="w-full text-sm">
              <tbody className="divide-y">
                {deliveryPartners.map((d) => (
                  <tr key={d.id} className="[&>td]:px-4 [&>td]:py-2.5">
                    <td className="font-medium">{d.name}</td>
                    <td className="text-muted-foreground">{d.phone}</td>
                    <td>{d.status}</td>
                    <td className="text-right text-xs">
                      {d.isVerified ? "Verified" : "Unverified"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="overflow-x-auto rounded-lg border">
          <div className="border-b px-4 py-3 font-semibold">Payment Mix</div>
          {paymentMix.length === 0 ? (
            <div className="text-muted-foreground px-4 py-5 text-center text-sm">
              No captured payments yet.
            </div>
          ) : (
            <table className="w-full text-sm">
              <tbody className="divide-y">
                {paymentMix.map((p) => (
                  <tr key={p.label} className="[&>td]:px-4 [&>td]:py-2.5">
                    <td className="font-medium">{p.label}</td>
                    <td className="text-right tabular-nums">{p.orders} txns</td>
                    <td className="text-right tabular-nums">{inr(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-lg border">
          <div className="border-b px-4 py-3 font-semibold">Recent Orders</div>
          <table className="w-full text-sm">
            <tbody className="divide-y">
              {recentOrders.length === 0 ? (
                <tr>
                  <td className="text-muted-foreground px-4 py-5 text-center">
                    No orders yet.
                  </td>
                </tr>
              ) : (
                recentOrders.map((o) => (
                  <tr key={o.id} className="[&>td]:px-4 [&>td]:py-2.5">
                    <td className="font-medium">#{o.orderNumber}</td>
                    <td className="text-muted-foreground">{o.orderType}</td>
                    <td>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-medium",
                          o.status === "COMPLETED"
                            ? "bg-primary/10 text-primary"
                            : o.status === "VOID"
                              ? "bg-destructive/10 text-destructive"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="text-right tabular-nums">{inr(o.grandTotal)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-lg border">
          <div className="border-b px-4 py-3 font-semibold">Recent Audit Activity</div>
          <table className="w-full text-sm">
            <tbody className="divide-y">
              {recentAuditLogs.length === 0 ? (
                <tr>
                  <td className="text-muted-foreground px-4 py-5 text-center">
                    No audit logs yet.
                  </td>
                </tr>
              ) : (
                recentAuditLogs.map((a) => (
                  <tr key={a.id} className="[&>td]:px-4 [&>td]:py-2.5">
                    <td className="font-medium text-xs">{a.action}</td>
                    <td className="text-muted-foreground text-xs">
                      {a.actorName ?? a.actorKind}
                    </td>
                    <td className="text-muted-foreground text-xs">
                      {a.reason ?? "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  sub,
}: {
  readonly label: string;
  readonly value: string;
  readonly sub: string;
}) {
  return (
    <div className="rounded-lg border p-4">
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-muted-foreground text-sm">{label}</div>
      <div className="text-muted-foreground mt-0.5 text-xs">{sub}</div>
    </div>
  );
}
