import Link from "next/link";
import { DownloadIcon, PlusIcon } from "lucide-react";

import { RestaurantActiveToggle } from "@/components/admin/restaurant-controls";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { isSuperAdmin, requireAdminPage } from "@/lib/admin-auth";
import { cn } from "@/lib/utils";
import { getRestaurantRevenueLeaderboard } from "@/services/super-admin.service";

const inr = (n: number): string =>
  `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default async function AdminRestaurantsPage() {
  const [ctx, rows] = await Promise.all([
    requireAdminPage(),
    getRestaurantRevenueLeaderboard(),
  ]);
  const canEdit = isSuperAdmin(ctx.role);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader
          title="Restaurants"
          description="Monitor revenue, working staff, and control outlet status."
        />
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/revenue-export"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            <DownloadIcon className="size-4" />
            Export CSV
          </a>
          <Link href="/admin/restaurants/new" className={cn(buttonVariants())}>
            <PlusIcon className="size-4" />
            Onboard restaurant
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No restaurants yet"
          description="Onboard your first restaurant to get started."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">Restaurant</th>
                <th className="px-4 py-2.5 text-left font-medium">Owner</th>
                <th className="px-4 py-2.5 text-right font-medium">Staff</th>
                <th className="px-4 py-2.5 text-right font-medium">Orders</th>
                <th className="px-4 py-2.5 text-right font-medium">30d Rev</th>
                <th className="px-4 py-2.5 text-right font-medium">Total Rev</th>
                <th className="px-4 py-2.5 text-left font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">Control</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id} className="[&>td]:px-4 [&>td]:py-3">
                  <td>
                    <Link
                      href={`/admin/restaurants/${r.id}`}
                      className="font-medium hover:underline"
                    >
                      {r.name}
                    </Link>
                    <div className="text-muted-foreground text-xs">
                      /{r.slug}
                      {r.city ? ` · ${r.city}` : ""}
                    </div>
                  </td>
                  <td>
                    <div>{r.ownerName ?? "—"}</div>
                    <div className="text-muted-foreground text-xs">
                      {r.ownerContact ?? "—"}
                    </div>
                  </td>
                  <td className="text-right tabular-nums">
                    <Link
                      href={`/admin/staff?restaurantId=${r.id}`}
                      className="hover:underline"
                    >
                      {r.staffCount}
                    </Link>
                  </td>
                  <td className="text-right tabular-nums">{r.totalOrders}</td>
                  <td className="text-right tabular-nums">{inr(r.revenue30d)}</td>
                  <td className="text-right font-medium tabular-nums">
                    {inr(r.totalRevenue)}
                  </td>
                  <td>
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                        r.isActive
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {r.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/admin/restaurants/${r.id}`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                      >
                        Manage
                      </Link>
                      <RestaurantActiveToggle
                        restaurantId={r.id}
                        isActive={r.isActive}
                        canEdit={canEdit}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="text-muted-foreground border-t px-4 py-2 text-xs">
            {rows.length} restaurant{rows.length === 1 ? "" : "s"}
          </div>
        </div>
      )}
    </div>
  );
}
