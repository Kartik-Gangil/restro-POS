import { CouponsManager } from "@/components/coupons/coupons-manager";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getManagerContextOrNull } from "@/lib/manager-auth";
import { listCoupons } from "@/services/coupon.service";

export default async function CouponsPage() {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    return (
      <div className="flex flex-col gap-6 p-4 lg:p-6">
        <PageHeader
          title="Coupons & Offers"
          description="Create promotional discount codes with minimum order, cap, and expiry limits."
        />
        <EmptyState
          title="No restaurant yet"
          description="Ask an admin to onboard your restaurant, then come back to manage coupons."
        />
      </div>
    );
  }
  const coupons = await listCoupons(ctx.restaurantId);
  return <CouponsManager coupons={coupons} />;
}
