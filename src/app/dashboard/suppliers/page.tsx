import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { SuppliersView } from "@/components/suppliers/suppliers-view";
import { getManagerContextOrNull } from "@/lib/manager-auth";
import {
  listExpiryAndLowStockAlerts,
  listPurchaseOrders,
  listSuppliers,
} from "@/services/supplier.service";

export default async function SuppliersPage() {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return (
      <div className="flex flex-col gap-6 p-4 lg:p-6">
        <PageHeader
          title="Suppliers, Purchase Orders & Alerts"
          description="Manage raw-material vendors, GRN stock receiving, low-stock & expiry alerts."
        />
        <EmptyState
          title="No restaurant yet"
          description="Ask an admin to onboard your restaurant, then come back to manage suppliers."
        />
      </div>
    );
  }
  const [suppliers, purchaseOrders, alerts] = await Promise.all([
    listSuppliers(ctx.restaurantId),
    listPurchaseOrders(ctx.restaurantId),
    listExpiryAndLowStockAlerts(ctx.restaurantId, 7),
  ]);
  return (
    <SuppliersView
      suppliers={suppliers}
      purchaseOrders={purchaseOrders}
      alerts={alerts}
    />
  );
}
