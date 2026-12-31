import { DeliveryPartnersManager } from "@/components/delivery/delivery-partners-manager";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getManagerContextOrNull } from "@/lib/manager-auth";
import { listDeliveryPartners } from "@/services/delivery-admin.service";

export default async function DeliveryPartnersPage() {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return (
      <div className="flex flex-col gap-6 p-4 lg:p-6">
        <PageHeader
          title="Delivery partners"
          description="Add and manage riders who deliver orders from your restaurant."
        />
        <EmptyState
          title="No restaurant yet"
          description="Ask an admin to onboard your restaurant, then come back to add delivery partners."
        />
      </div>
    );
  }

  const partners = await listDeliveryPartners(ctx.restaurantId);
  return <DeliveryPartnersManager partners={partners} />;
}
