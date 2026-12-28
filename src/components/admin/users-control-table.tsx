"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  toggleUserSuspendAction,
  updateUserRoleAction,
} from "@/actions/super-admin.actions";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Paginated } from "@/types";
import type { AdminUserListItemDTO } from "@/types/admin";

const STATUS_CLASS: Record<AdminUserListItemDTO["status"], string> = {
  active: "bg-primary/10 text-primary",
  suspended: "bg-destructive/10 text-destructive",
  deleted: "bg-muted text-muted-foreground",
};

const ROLE_OPTIONS = ["MANAGER", "ADMIN", "SUPER_ADMIN"] as const;

export function UsersControlTable({
  data,
  currentUserId,
  canEdit,
}: {
  readonly data: Paginated<AdminUserListItemDTO>;
  readonly currentUserId: string;
  readonly canEdit: boolean;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (data.items.length === 0) {
    return (
      <EmptyState
        title="No users yet"
        description="Onboard a restaurant to create the first manager account."
      />
    );
  }

  const handleRoleChange = (
    userId: string,
    role: "MANAGER" | "ADMIN" | "SUPER_ADMIN",
  ) => {
    setError(null);
    setPendingId(userId);
    startTransition(async () => {
      const res = await updateUserRoleAction({ userId, role });
      setPendingId(null);
      if (!res.ok) {
        setError(res.error ?? "Failed to update role");
        return;
      }
      router.refresh();
    });
  };

  const handleSuspendToggle = (userId: string, currentlySuspended: boolean) => {
    setError(null);
    setPendingId(userId);
    startTransition(async () => {
      const res = await toggleUserSuspendAction({
        userId,
        suspended: !currentlySuspended,
      });
      setPendingId(null);
      if (!res.ok) {
        setError(res.error ?? "Failed to update account");
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <div className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-sm">
          {error}
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">Name</th>
              <th className="px-4 py-2.5 text-left font-medium">Contact</th>
              <th className="px-4 py-2.5 text-left font-medium">Role</th>
              <th className="px-4 py-2.5 text-left font-medium">Status</th>
              <th className="px-4 py-2.5 text-right font-medium">
                Restaurants
              </th>
              {canEdit ? (
                <th className="px-4 py-2.5 text-right font-medium">Actions</th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.items.map((user) => {
              const isSelf = user.id === currentUserId;
              const isSuspended = user.status === "suspended";
              const isDeleted = user.status === "deleted";
              const busy = pendingId === user.id;

              return (
                <tr key={user.id} className="[&>td]:px-4 [&>td]:py-3">
                  <td className="font-medium">
                    {user.name ?? "—"}
                    {isSelf ? (
                      <span className="text-muted-foreground ml-1.5 text-xs">
                        (you)
                      </span>
                    ) : null}
                  </td>
                  <td className="text-muted-foreground">
                    {user.email ?? user.phone ?? "—"}
                  </td>
                  <td>
                    {canEdit && !isDeleted ? (
                      <select
                        value={user.role}
                        disabled={busy || isSelf}
                        onChange={(e) => {
                          const next = e.target.value;
                          if (
                            next === "MANAGER" ||
                            next === "ADMIN" ||
                            next === "SUPER_ADMIN"
                          ) {
                            handleRoleChange(user.id, next);
                          }
                        }}
                        className="bg-background rounded-md border px-2 py-1 text-xs font-medium"
                      >
                        {ROLE_OPTIONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-xs font-medium">{user.role}</span>
                    )}
                  </td>
                  <td>
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize",
                        STATUS_CLASS[user.status],
                      )}
                    >
                      {user.status}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">
                    {user.restaurantCount}
                  </td>
                  {canEdit ? (
                    <td className="text-right">
                      {!isSelf && !isDeleted ? (
                        <Button
                          type="button"
                          size="sm"
                          variant={isSuspended ? "default" : "outline"}
                          disabled={busy}
                          onClick={() =>
                            handleSuspendToggle(user.id, isSuspended)
                          }
                        >
                          {busy
                            ? "…"
                            : isSuspended
                              ? "Reactivate"
                              : "Suspend"}
                        </Button>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="text-muted-foreground border-t px-4 py-2 text-xs">
          {data.total} user{data.total === 1 ? "" : "s"}
        </div>
      </div>
    </div>
  );
}
