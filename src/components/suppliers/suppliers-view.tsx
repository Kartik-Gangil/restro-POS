"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangleIcon, CheckCircle2Icon } from "lucide-react";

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
import type {
  InventoryAlertDTO,
  PurchaseOrderDTO,
  SupplierDTO,
} from "@/services/supplier.service";

const inr = (n: number): string =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function SuppliersView({
  suppliers,
  purchaseOrders,
  alerts,
}: {
  readonly suppliers: readonly SupplierDTO[];
  readonly purchaseOrders: readonly PurchaseOrderDTO[];
  readonly alerts: readonly InventoryAlertDTO[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim() || null,
          gstin: gstin.trim() || null,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Failed to add supplier");
        return;
      }
      setName("");
      setPhone("");
      setGstin("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleReceivePo = async (poId: string) => {
    await fetch(`/api/purchase-orders/${poId}/receive`, { method: "POST" });
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <PageHeader
        title="Suppliers, Purchase Orders & Alerts"
        description="Manage raw-material vendors, GRN stock receiving, low-stock & expiry alerts."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangleIcon className="size-4 text-amber-500" />
            Low Stock &amp; Expiry Alerts (Next 7 Days)
          </CardTitle>
          <CardDescription>
            {alerts.length} item(s) need attention or restocking
          </CardDescription>
        </CardHeader>
        <CardContent>
          {alerts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              All tracked stock items are healthy.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2">Item</th>
                    <th className="py-2 text-right">On Hand</th>
                    <th className="py-2 text-right">Reorder At</th>
                    <th className="py-2">Expiry</th>
                    <th className="py-2">Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts.map((a) => (
                    <tr key={a.id} className="border-b last:border-0">
                      <td className="py-2 font-medium">{a.name}</td>
                      <td className="py-2 text-right">
                        {a.onHand} {a.unit}
                      </td>
                      <td className="py-2 text-right">
                        {a.reorderLevel != null ? `${a.reorderLevel} ${a.unit}` : "—"}
                      </td>
                      <td className="py-2 text-xs text-muted-foreground">
                        {a.expiryDate
                          ? new Date(a.expiryDate).toLocaleDateString("en-IN")
                          : "—"}
                      </td>
                      <td className="py-2">
                        <div className="flex gap-1.5">
                          {a.isLowStock ? (
                            <Badge variant="destructive">Low Stock</Badge>
                          ) : null}
                          {a.isExpiringSoon ? (
                            <Badge variant="secondary">Expiring Soon</Badge>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Supplier</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleAddSupplier}
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            <input
              required
              placeholder="Supplier name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            />
            <input
              placeholder="Phone (optional)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            />
            <input
              placeholder="GSTIN (optional)"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              className="border-input bg-background h-9 rounded-md border px-3 text-sm uppercase"
            />
            <div className="flex items-center gap-3 sm:col-span-3">
              <Button type="submit" size="sm" disabled={busy}>
                {busy ? "Saving..." : "Add Supplier"}
              </Button>
              {error ? <p className="text-xs text-destructive">{error}</p> : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Suppliers ({suppliers.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {suppliers.length === 0 ? (
              <p className="text-sm text-muted-foreground">No suppliers yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2">Name</th>
                      <th className="py-2">Phone</th>
                      <th className="py-2">GSTIN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suppliers.map((s) => (
                      <tr key={s.id} className="border-b last:border-0">
                        <td className="py-2 font-medium">{s.name}</td>
                        <td className="py-2 text-muted-foreground">{s.phone ?? "—"}</td>
                        <td className="py-2 font-mono text-xs">{s.gstin ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Purchase Orders ({purchaseOrders.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {purchaseOrders.length === 0 ? (
              <p className="text-sm text-muted-foreground">No purchase orders yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2">PO #</th>
                      <th className="py-2">Supplier</th>
                      <th className="py-2 text-right">Amount</th>
                      <th className="py-2">Status</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchaseOrders.map((po) => (
                      <tr key={po.id} className="border-b last:border-0">
                        <td className="py-2 font-mono text-xs">{po.poNumber}</td>
                        <td className="py-2">{po.supplierName}</td>
                        <td className="py-2 text-right">{inr(po.totalAmount)}</td>
                        <td className="py-2">
                          <Badge
                            variant={po.status === "RECEIVED" ? "default" : "secondary"}
                          >
                            {po.status}
                          </Badge>
                        </td>
                        <td className="py-2 text-right">
                          {po.status !== "RECEIVED" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleReceivePo(po.id)}
                            >
                              <CheckCircle2Icon className="mr-1 size-3.5" />
                              Receive (GRN)
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Received</span>
                          )}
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
    </div>
  );
}
