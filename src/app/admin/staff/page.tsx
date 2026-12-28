import Link from "next/link";

import { PageHeader } from "@/components/shared/page-header";
import {
  getAllPlatformStaff,
  getRestaurantRevenueLeaderboard,
} from "@/services/super-admin.service";

interface PageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminStaffPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const restaurantId =
    typeof sp.restaurantId === "string" && sp.restaurantId.trim().length > 0
      ? sp.restaurantId.trim()
      : undefined;

  const [staff, restaurants] = await Promise.all([
    getAllPlatformStaff(restaurantId),
    getRestaurantRevenueLeaderboard(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Working Staff (Restaurant-wise)"
        description="View every working staff member and their POS permissions across all restaurants."
      />

      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/staff"
          className={`rounded-md border px-3 py-1.5 text-xs font-medium ${!restaurantId ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
        >
          All restaurants
        </Link>
        {restaurants.map((r) => (
          <Link
            key={r.id}
            href={`/admin/staff?restaurantId=${r.id}`}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium ${restaurantId === r.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
          >
            {r.name} ({r.staffCount})
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">Name</th>
              <th className="px-4 py-2.5 text-left font-medium">Restaurant</th>
              <th className="px-4 py-2.5 text-left font-medium">Role</th>
              <th className="px-4 py-2.5 text-left font-medium">Phone</th>
              <th className="px-4 py-2.5 text-left font-medium">Status</th>
              <th className="px-4 py-2.5 text-left font-medium">Permissions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {staff.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="text-muted-foreground px-4 py-6 text-center"
                >
                  No staff found for this filter.
                </td>
              </tr>
            ) : (
              staff.map((s) => (
                <tr key={s.id} className="[&>td]:px-4 [&>td]:py-3">
                  <td className="font-medium">{s.fullName}</td>
                  <td>
                    <Link
                      href={`/admin/restaurants/${s.restaurantId}`}
                      className="hover:underline"
                    >
                      {s.restaurantName}
                    </Link>
                  </td>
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
        <div className="text-muted-foreground border-t px-4 py-2 text-xs">
          {staff.length} staff member{staff.length === 1 ? "" : "s"}
        </div>
      </div>
    </div>
  );
}
