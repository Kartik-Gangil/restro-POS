"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2Icon } from "lucide-react";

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
import type { CouponDTO } from "@/services/coupon.service";

export function CouponsManager({
  coupons,
}: {
  readonly coupons: readonly CouponDTO[];
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          description: description.trim() || null,
          discountType,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount || 0),
          maxDiscount: maxDiscount ? Number(maxDiscount) : null,
          usageLimit: usageLimit ? Number(usageLimit) : null,
          validUntil: validUntil ? new Date(`${validUntil}T23:59:59+05:30`).toISOString() : null,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Failed to create coupon");
        return;
      }
      setCode("");
      setDescription("");
      setDiscountValue("10");
      setMinOrderAmount("0");
      setMaxDiscount("");
      setUsageLimit("");
      setValidUntil("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (id: string, isActive: boolean) => {
    await fetch(`/api/coupons/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !isActive }),
    });
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/coupons/${id}`, { method: "DELETE" });
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <PageHeader
        title="Coupons & Offers"
        description="Create promotional discount codes with minimum order, cap, and expiry limits."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create Coupon</CardTitle>
          <CardDescription>Codes are automatically saved in UPPERCASE.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Code
              <input
                required
                placeholder="WELCOME10"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground uppercase"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Type
              <select
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value === "FLAT" ? "FLAT" : "PERCENT")
                }
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground"
              >
                <option value="PERCENT">Percent (%)</option>
                <option value="FLAT">Flat (₹)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Value
              <input
                required
                type="number"
                min="1"
                step="0.01"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Min Order (₹)
              <input
                type="number"
                min="0"
                step="1"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Max Discount (₹, optional)
              <input
                type="number"
                min="0"
                step="1"
                placeholder="No cap"
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Usage Limit (optional)
              <input
                type="number"
                min="1"
                step="1"
                placeholder="Unlimited"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Valid Until (optional)
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Description (optional)
              <input
                placeholder="10% off first order"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="border-input bg-background h-9 rounded-md border px-3 text-sm text-foreground"
              />
            </label>
            <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-4">
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? "Creating..." : "Create Coupon"}
              </Button>
              {error ? <p className="text-xs text-destructive">{error}</p> : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active &amp; Past Coupons</CardTitle>
          <CardDescription>{coupons.length} coupon(s) configured</CardDescription>
        </CardHeader>
        <CardContent>
          {coupons.length === 0 ? (
            <p className="text-sm text-muted-foreground">No coupons created yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2">Code</th>
                    <th className="py-2">Offer</th>
                    <th className="py-2 text-right">Min Order</th>
                    <th className="py-2 text-right">Uses</th>
                    <th className="py-2">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((c) => (
                    <tr key={c.id} className="border-b last:border-0">
                      <td className="py-2 font-mono font-medium">{c.code}</td>
                      <td className="py-2">
                        {c.discountType === "PERCENT"
                          ? `${c.discountValue}% off`
                          : `₹${c.discountValue} off`}
                        {c.maxDiscount != null ? ` (cap ₹${c.maxDiscount})` : ""}
                      </td>
                      <td className="py-2 text-right">₹{c.minOrderAmount}</td>
                      <td className="py-2 text-right">
                        {c.usedCount}
                        {c.usageLimit != null ? ` / ${c.usageLimit}` : ""}
                      </td>
                      <td className="py-2">
                        <Badge variant={c.isActive ? "default" : "secondary"}>
                          {c.isActive ? "Active" : "Paused"}
                        </Badge>
                      </td>
                      <td className="py-2 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => toggleActive(c.id, c.isActive)}
                          >
                            {c.isActive ? "Pause" : "Enable"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(c.id)}
                          >
                            <Trash2Icon className="size-4 text-destructive" />
                          </Button>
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
    </div>
  );
}
