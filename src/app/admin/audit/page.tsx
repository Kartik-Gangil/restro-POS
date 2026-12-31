import Link from "next/link";

import { PageHeader } from "@/components/shared/page-header";
import { getPlatformAuditTrail } from "@/services/super-admin.service";

const formatIst = (iso: string): string =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "short",
    timeStyle: "short",
  });

export default async function AdminAuditPage() {
  const logs = await getPlatformAuditTrail({ limit: 150 });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Platform Audit Trail"
        description="Cross-restaurant activity log for voids, discounts, settlements, and rights changes."
      />
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">Time (IST)</th>
              <th className="px-4 py-2.5 text-left font-medium">Restaurant</th>
              <th className="px-4 py-2.5 text-left font-medium">Action</th>
              <th className="px-4 py-2.5 text-left font-medium">Actor</th>
              <th className="px-4 py-2.5 text-left font-medium">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {logs.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="text-muted-foreground px-4 py-6 text-center"
                >
                  No audit events recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="[&>td]:px-4 [&>td]:py-3">
                  <td className="text-muted-foreground whitespace-nowrap text-xs tabular-nums">
                    {formatIst(log.createdAt)}
                  </td>
                  <td>
                    <Link
                      href={`/admin/restaurants/${log.restaurantId}`}
                      className="font-medium hover:underline"
                    >
                      {log.restaurantName}
                    </Link>
                  </td>
                  <td className="font-mono text-xs">{log.action}</td>
                  <td className="text-muted-foreground text-xs">
                    {log.actorName ?? log.actorKind}
                  </td>
                  <td className="text-muted-foreground text-xs">
                    {log.reason ?? "—"}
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
