"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { toggleRestaurantActiveAction } from "@/actions/super-admin.actions";
import { Button } from "@/components/ui/button";

export function RestaurantActiveToggle({
  restaurantId,
  isActive,
  canEdit,
}: {
  readonly restaurantId: string;
  readonly isActive: boolean;
  readonly canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!canEdit) {
    return (
      <span className="text-muted-foreground text-xs">
        {isActive ? "Active" : "Inactive"}
      </span>
    );
  }

  const onToggle = () => {
    setError(null);
    startTransition(async () => {
      const res = await toggleRestaurantActiveAction({
        restaurantId,
        isActive: !isActive,
      });
      if (!res.ok) {
        setError(res.error ?? "Failed to update status");
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        variant={isActive ? "outline" : "default"}
        disabled={pending}
        onClick={onToggle}
      >
        {pending ? "Updating…" : isActive ? "Deactivate" : "Activate"}
      </Button>
      {error ? <span className="text-destructive text-xs">{error}</span> : null}
    </div>
  );
}
