"use client";

import { useState, type FormEvent } from "react";

import { toast } from "sonner";

import { updateDeliverySettingsAction } from "@/actions/delivery-admin.actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useServerAction } from "@/hooks/use-server-action";
import type { DeliverySettingsDTO } from "@/services/delivery-admin.service";

const parseNullableNumber = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
};

export function DeliverySettingsCard({
  settings,
}: {
  readonly settings: DeliverySettingsDTO;
}) {
  const [enabled, setEnabled] = useState(settings.serviceDelivery);
  const [fee, setFee] = useState(
    settings.deliveryFeeFlat !== null ? String(settings.deliveryFeeFlat) : "",
  );
  const [minOrder, setMinOrder] = useState(
    settings.minDeliveryOrder !== null ? String(settings.minDeliveryOrder) : "",
  );
  const [radiusKm, setRadiusKm] = useState(
    settings.deliveryRadiusKm !== null ? String(settings.deliveryRadiusKm) : "",
  );

  const save = useServerAction(updateDeliverySettingsAction, {
    refresh: true,
    onSuccess: () => toast.success("Delivery settings saved"),
    onError: (msg) => toast.error(msg),
  });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    save.execute({
      serviceDelivery: enabled,
      deliveryFeeFlat: parseNullableNumber(fee),
      minDeliveryOrder: parseNullableNumber(minOrder),
      deliveryRadiusKm: parseNullableNumber(radiusKm),
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>App delivery settings</CardTitle>
        <CardDescription>
          Control delivery availability, flat delivery fee, minimum order value, and radius for the Customer Ordering app.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="service-delivery" className="text-sm font-medium">
              {enabled ? "Delivery enabled" : "Delivery disabled"}
            </label>
            <Switch
              id="service-delivery"
              checked={enabled}
              onCheckedChange={setEnabled}
            />
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-muted-foreground text-xs font-medium">
                Flat delivery fee (₹)
              </label>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 30"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-muted-foreground text-xs font-medium">
                Min delivery order (₹)
              </label>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 199"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-muted-foreground text-xs font-medium">
                Delivery radius (km)
              </label>
              <Input
                type="number"
                min="0"
                step="0.1"
                placeholder="e.g. 5"
                value={radiusKm}
                onChange={(e) => setRadiusKm(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving..." : "Save delivery settings"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
