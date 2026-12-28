import type { ReactNode } from "react";
import Link from "next/link";
import {
  DownloadIcon,
  IndianRupeeIcon,
  PlusIcon,
  ReceiptTextIcon,
  StoreIcon,
  UserCogIcon,
  UsersIcon,
} from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  getPlatformOverview,
  getRestaurantRevenueLeaderboard,
} from "@/services/super-admin.service";

const inr = (n: number): string =>
  `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default async function AdminOverviewPage() {
  const [overview, leaderboard] = await Promise.all([
    getPlatformOverview(),
    getRestaurantRevenueLeaderboard(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader
          title="Platform Overview & Revenue"
          description="All restaurants, working staff, orders, and revenue across the platform."
        />
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/revenue-export"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            <DownloadIcon className="size-4" />
            Export Revenue CSV
          </a>
          <Link href="/admin/restaurants/new" className={cn(buttonVariants())}>
            <PlusIcon className="size-4" />
            Onboard restaurant
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          icon={<IndianRupeeIcon className="size-5" />}
          label="Total Revenue (All-time)"
          value={inr(overview.totalRevenue)}
          sub={`GST: ${inr(overview.totalGst)} · Discounts: ${inr(overview.totalDiscount)}`}
        />
        <StatCard
          icon={<IndianRupeeIcon className="size-5" />}
          label="Revenue (Last 30 days)"
          value={inr(overview.revenue30d)}
          sub={`${overview.orders30d} completed orders`}
        />
        <StatCard
          icon={<ReceiptTextIcon className="size-5" />}
          label="Completed Orders"
          value={String(overview.completedOrders)}
          sub={`AOV: ${inr(overview.avgOrderValue)} · Void: ${overview.voidOrders}`}
        />
        <StatCard
          icon={<StoreIcon className="size-5" />}
          label="Restaurants"
          value={`${overview.activeRestaurants} / ${overview.totalRestaurants}`}
          sub="Active / Total"
        />
        <StatCard
          icon={<UserCogIcon className="size-5" />}
          label="Working Staff"
          value={`${overview.activeStaff} / ${overview.totalStaff}`}
          sub="Active / Total across all outlets"
        />
        <StatCard
          icon={<UsersIcon className="size-5" />}
          label="Platform Users"
          value={String(overview.totalUsers)}
          sub={
            overview.suspendedUsers > 0
              ? `${overview.suspendedUsers} suspended`
              : "All accounts active"
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <BreakdownCard title="Payment Mode Mix" items={overview.paymentMix} />
        <BreakdownCard title="Order Type Breakdown" items={overview.orderTypes} />
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="font-semibold">Revenue by Restaurant</h2>
          <Link
            href="/admin/restaurants"
            className="text-primary text-xs font-medium underline"
          >
            Manage all
          </Link>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">Restaurant</th>
              <th className="px-4 py-2.5 text-right font-medium">Staff</th>
              <th className="px-4 py-2.5 text-right font-medium">Orders</th>
              <th className="px-4 py-2.5 text-right font-medium">30d Revenue</th>
              <th className="px-4 py-2.5 text-right font-medium">All-time Revenue</th>
              <th className="px-4 py-2.5 text-right font-medium">AOV</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {leaderboard.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="text-muted-foreground px-4 py-6 text-center"
                >
                  No restaurants onboarded yet.
                </td>
              </tr>
            ) : (
              leaderboard.map((r) => (
                <tr key={r.id} className="[&>td]:px-4 [&>td]:py-3">
                  <td>
                    <Link
                      href={`/admin/restaurants/${r.id}`}
                      className="font-medium hover:underline"
                    >
                      {r.name}
                    </Link>
                    <div className="text-muted-foreground text-xs">
                      {r.city ?? r.slug}
                    </div>
                  </td>
                  <td className="text-right tabular-nums">{r.staffCount}</td>
                  <td className="text-right tabular-nums">{r.totalOrders}</td>
                  <td className="text-right tabular-nums">{inr(r.revenue30d)}</td>
                  <td className="text-right font-medium tabular-nums">
                    {inr(r.totalRevenue)}
                  </td>
                  <td className="text-right tabular-nums">
                    {inr(r.avgOrderValue)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
}: {
  readonly icon: ReactNode;
  readonly label: string;
  readonly value: string;
  readonly sub?: string;
}) {
  return (
    <div className="flex items-start gap-4 rounded-lg border p-4">
      <div className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-md">
        {icon}
      </div>
      <div>
        <div className="text-2xl font-semibold tabular-nums">{value}</div>
        <div className="text-muted-foreground text-sm">{label}</div>
        {sub ? (
          <div className="text-muted-foreground mt-0.5 text-xs">{sub}</div>
        ) : null}
      </div>
    </div>
  );
}

function BreakdownCard({
  title,
  items,
}: {
  readonly title: string;
  readonly items: readonly {
    readonly label: string;
    readonly orders: number;
    readonly amount: number;
  }[];
}) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="border-b px-4 py-3 font-semibold">{title}</div>
      {items.length === 0 ? (
        <div className="text-muted-foreground px-4 py-6 text-center text-sm">
          No completed orders yet.
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-4 py-2 text-left font-medium">Category</th>
              <th className="px-4 py-2 text-right font-medium">Count</th>
              <th className="px-4 py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.map((item) => (
              <tr key={item.label} className="[&>td]:px-4 [&>td]:py-2.5">
                <td className="font-medium">{item.label}</td>
                <td className="text-right tabular-nums">{item.orders}</td>
                <td className="text-right tabular-nums">{inr(item.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
