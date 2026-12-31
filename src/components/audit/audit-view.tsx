"use client";

import { useRouter } from "next/navigation";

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
import type { AuditLogDTO } from "@/services/audit.service";

const ACTION_FILTERS: readonly { readonly value: string; readonly label: string }[] = [
  { value: "", label: "All Events" },
  { value: "ORDER_VOIDED", label: "Order Voids" },
  { value: "ORDER_LINE_VOIDED", label: "Item Voids" },
  { value: "DISCOUNT_APPLIED", label: "Discounts" },
  { value: "ORDER_SETTLED", label: "Settlements" },
  { value: "STAFF_RIGHTS_UPDATED", label: "Rights Changes" },
];

const formatIstTime = (iso: string): string => {
  const date = new Date(iso);
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const actionBadgeVariant = (
  action: string,
): "default" | "secondary" | "destructive" | "outline" => {
  if (action === "ORDER_VOIDED" || action === "ORDER_LINE_VOIDED") {
    return "destructive";
  }
  if (action === "DISCOUNT_APPLIED") {
    return "default";
  }
  if (action === "STAFF_RIGHTS_UPDATED") {
    return "outline";
  }
  return "secondary";
};

const formatMetadata = (metadata: unknown): string => {
  if (metadata == null || typeof metadata !== "object") {
    return "—";
  }
  const entries = Object.entries(metadata as Record<string, unknown>);
  if (entries.length === 0) {
    return "—";
  }
  return entries
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(" · ");
};

export interface StaffRightsRow {
  readonly id: string;
  readonly employeeCode: string;
  readonly name: string;
  readonly role: string;
  readonly status: string;
  readonly canVoidOrders: boolean;
  readonly canApplyDiscount: boolean;
  readonly maxDiscountPct: number;
  readonly canSettleBills: boolean;
  readonly canViewReports: boolean;
}

export function AuditView({
  logs,
  activeAction,
  staffRights,
}: {
  readonly logs: readonly AuditLogDTO[];
  readonly activeAction: string;
  readonly staffRights: readonly StaffRightsRow[];
}) {
  const router = useRouter();

  const selectAction = (value: string) => {
    const query = value ? `?action=${encodeURIComponent(value)}` : "";
    router.push(`/dashboard/audit${query}`);
  };

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <PageHeader
        title="Audit Log & User Rights"
        description="Track voids, discounts, bill settlements, and staff permission boundaries."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Staff Permissions Matrix</CardTitle>
          <CardDescription>
            Role-scoped capabilities stored per staff member (voids, discount caps, billing, reports).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {staffRights.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No staff members added yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2">Code</th>
                    <th className="py-2">Name</th>
                    <th className="py-2">Role</th>
                    <th className="py-2 text-center">Void Orders</th>
                    <th className="py-2 text-center">Discount</th>
                    <th className="py-2 text-right">Max %</th>
                    <th className="py-2 text-center">Settle Bills</th>
                    <th className="py-2 text-center">Reports</th>
                  </tr>
                </thead>
                <tbody>
                  {staffRights.map((s) => (
                    <tr key={s.id} className="border-b last:border-0">
                      <td className="py-2 font-mono text-xs">{s.employeeCode}</td>
                      <td className="py-2 font-medium">{s.name}</td>
                      <td className="py-2">
                        <Badge variant="outline">{s.role}</Badge>
                      </td>
                      <td className="py-2 text-center">
                        {s.canVoidOrders ? "Yes" : "No"}
                      </td>
                      <td className="py-2 text-center">
                        {s.canApplyDiscount ? "Yes" : "No"}
                      </td>
                      <td className="py-2 text-right">{s.maxDiscountPct}%</td>
                      <td className="py-2 text-center">
                        {s.canSettleBills ? "Yes" : "No"}
                      </td>
                      <td className="py-2 text-center">
                        {s.canViewReports ? "Yes" : "No"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        {ACTION_FILTERS.map((f) => (
          <Button
            key={f.value || "all"}
            size="sm"
            variant={activeAction === f.value ? "default" : "outline"}
            onClick={() => selectAction(f.value)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Activity Trail</CardTitle>
          <CardDescription>
            Showing latest {logs.length} audit events (IST)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No audit events recorded for this filter yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2">Time (IST)</th>
                    <th className="py-2">Action</th>
                    <th className="py-2">Actor</th>
                    <th className="py-2">Entity</th>
                    <th className="py-2">Reason</th>
                    <th className="py-2">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((row) => (
                    <tr key={row.id} className="border-b last:border-0">
                      <td className="py-2 whitespace-nowrap text-xs text-muted-foreground">
                        {formatIstTime(row.createdAt)}
                      </td>
                      <td className="py-2">
                        <Badge variant={actionBadgeVariant(row.action)}>
                          {row.action}
                        </Badge>
                      </td>
                      <td className="py-2">
                        <span className="font-medium">
                          {row.actorName ?? row.actorKind}
                        </span>
                        <span className="ml-1 text-xs text-muted-foreground">
                          ({row.actorKind})
                        </span>
                      </td>
                      <td className="py-2 font-mono text-xs">
                        {row.entityType}:{row.entityId.slice(0, 8)}
                      </td>
                      <td className="py-2 text-muted-foreground">
                        {row.reason ?? "—"}
                      </td>
                      <td className="py-2 text-xs text-muted-foreground">
                        {formatMetadata(row.metadata)}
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
