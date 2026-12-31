"use client";

import { useState, type FormEvent } from "react";

import { toast } from "sonner";

import {
  createDeliveryPartnerAction,
  updateDeliveryPartnerAction,
} from "@/actions/delivery-admin.actions";
import { EmptyState } from "@/components/shared/empty-state";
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
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/use-server-action";
import type { DeliveryPartnerDTO } from "@/services/delivery-admin.service";

const STATUS_STYLE: Record<string, string> = {
  AVAILABLE: "bg-emerald-100 text-emerald-800",
  BUSY: "bg-amber-100 text-amber-800",
  OFFLINE: "bg-muted text-muted-foreground",
  SUSPENDED: "bg-red-100 text-red-800",
};

export function DeliveryPartnersManager({
  partners,
}: {
  readonly partners: readonly DeliveryPartnerDTO[];
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91");
  const [vehicleType, setVehicleType] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");

  const create = useServerAction(createDeliveryPartnerAction, {
    refresh: true,
    onSuccess: () => {
      toast.success("Delivery partner added");
      setName("");
      setPhone("+91");
      setVehicleType("");
      setVehicleNumber("");
    },
    onError: (msg) => toast.error(msg),
  });

  const update = useServerAction(updateDeliveryPartnerAction, {
    refresh: true,
    onSuccess: () => toast.success("Delivery partner updated"),
    onError: (msg) => toast.error(msg),
  });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    create.execute({
      name: name.trim(),
      phone: phone.trim(),
      vehicleType: vehicleType.trim() || undefined,
      vehicleNumber: vehicleNumber.trim() || undefined,
      isVerified: true,
    });
  };

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <PageHeader
        title="Delivery partners"
        description="Add riders here so they can sign in to the Delivery Partner app with phone OTP."
      />

      <Card>
        <CardHeader>
          <CardTitle>Add delivery partner</CardTitle>
          <CardDescription>
            Phone number must match the rider&apos;s Firebase OTP login in E.164 format (e.g. +919811122233).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="grid gap-3 md:grid-cols-5">
            <Input
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              placeholder="+919811122233"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
            <Input
              placeholder="Vehicle (e.g. Bike)"
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
            />
            <Input
              placeholder="Vehicle no."
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
            />
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Adding..." : "Add rider"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {partners.length === 0 ? (
        <EmptyState
          title="No delivery partners yet"
          description="Add your first rider above to enable delivery app sign-in and order assignment."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {partners.map((partner) => (
            <Card key={partner.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{partner.name}</CardTitle>
                    <CardDescription className="font-mono text-xs">
                      {partner.phone}
                    </CardDescription>
                  </div>
                  <Badge className={STATUS_STYLE[partner.status] ?? ""}>
                    {partner.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                <div className="text-muted-foreground">
                  {partner.vehicleType || "Vehicle not set"}
                  {partner.vehicleNumber ? ` · ${partner.vehicleNumber}` : ""}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={update.isPending}
                    onClick={() =>
                      update.execute({
                        id: partner.id,
                        isVerified: !partner.isVerified,
                      })
                    }
                  >
                    {partner.isVerified ? "Verified" : "Mark verified"}
                  </Button>
                  <Button
                    size="sm"
                    variant={partner.isActive ? "ghost" : "default"}
                    className={partner.isActive ? "text-destructive" : ""}
                    disabled={update.isPending}
                    onClick={() =>
                      update.execute({
                        id: partner.id,
                        isActive: !partner.isActive,
                        ...(partner.isActive ? {} : { status: "OFFLINE" }),
                      })
                    }
                  >
                    {partner.isActive ? "Suspend" : "Activate"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
