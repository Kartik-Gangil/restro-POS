"use client";

import { useState } from "react";

import { toast } from "sonner";

import { assignDeliveryPartnerAction } from "@/actions/delivery-admin.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useServerAction } from "@/hooks/use-server-action";
import type {
  DeliveryPartnerDTO,
  OrderDeliveryDTO,
} from "@/services/delivery-admin.service";

export function DeliveryAssignmentCard({
  orderId,
  delivery,
  partners,
}: {
  readonly orderId: string;
  readonly delivery: OrderDeliveryDTO | null;
  readonly partners: readonly DeliveryPartnerDTO[];
}) {
  const activePartners = partners.filter(
    (p) => p.isActive && p.status !== "SUSPENDED",
  );
  const [selectedId, setSelectedId] = useState(
    delivery?.deliveryPartner?.id ?? activePartners[0]?.id ?? "",
  );
  const [generateOtp, setGenerateOtp] = useState(!delivery?.hasOtp);
  const [latestOtp, setLatestOtp] = useState<string | null>(null);
  const isDelivered = delivery?.status === "DELIVERED";
  const isFinalized =
    isDelivered || delivery?.status === "CANCELLED";

  const assign = useServerAction(assignDeliveryPartnerAction, {
    refresh: true,
    onSuccess: (res) => {
      toast.success("Delivery partner assigned");
      if (res?.plainOtp) {
        setLatestOtp(res.plainOtp);
      }
    },
    onError: (msg) => toast.error(msg),
  });

  return (
    <div className="px-4 pb-6 lg:px-6 print:hidden">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Delivery assignment</CardTitle>
              <CardDescription>
                {isDelivered
                  ? "Delivery completed."
                  : isFinalized
                    ? "Delivery cancelled."
                    : "Assign an active delivery partner and optionally generate a 4-digit delivery OTP."}
              </CardDescription>
            </div>
            <Badge variant="secondary">
              {delivery?.status ?? "UNASSIGNED"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {delivery?.deliveryPartner ? (
            <p className="text-sm">
              {isDelivered ? "Delivered by " : "Assigned to "}
              <span className="font-medium">
                {delivery.deliveryPartner.name}
              </span>{" "}
              ({delivery.deliveryPartner.phone})
              {!isFinalized && delivery.hasOtp ? " · OTP enabled" : ""}
            </p>
          ) : (
            <p className="text-muted-foreground text-sm">
              No delivery partner assigned yet.
            </p>
          )}

          {latestOtp ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
              Delivery OTP:{" "}
              <span className="font-mono text-base font-semibold">
                {latestOtp}
              </span>{" "}
              — share this with the customer. (Shown once.)
            </div>
          ) : null}

          {isFinalized ? (
            <p className="text-muted-foreground text-sm">
              {isDelivered
                ? "This order has been delivered. Rider assignment is closed."
                : "This delivery is cancelled. Rider assignment is closed."}
            </p>
          ) : activePartners.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No active riders available. Add one under{" "}
              <a
                href="/dashboard/delivery-partners"
                className="text-foreground underline"
              >
                Delivery partners
              </a>
              .
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm"
              >
                {activePartners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.status})
                  </option>
                ))}
              </select>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={generateOtp}
                  onChange={(e) => setGenerateOtp(e.target.checked)}
                />
                Generate 4-digit OTP
              </label>

              <Button
                size="sm"
                disabled={!selectedId || assign.isPending}
                onClick={() =>
                  assign.execute({
                    orderId,
                    deliveryPartnerId: selectedId,
                    generateOtp,
                  })
                }
              >
                {assign.isPending
                  ? "Assigning..."
                  : delivery?.deliveryPartner
                    ? "Reassign rider"
                    : "Assign rider"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
