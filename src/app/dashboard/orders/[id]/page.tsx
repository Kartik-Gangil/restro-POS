import { notFound } from "next/navigation";

import { DeliveryAssignmentCard } from "@/components/orders/delivery-assignment-card";
import { OrderDetail } from "@/components/orders/order-detail";
import { getManagerContextOrNull } from "@/lib/manager-auth";
import {
  getOrderDelivery,
  listDeliveryPartners,
} from "@/services/delivery-admin.service";
import { getMenu } from "@/services/menu-item.service";
import { getOrder } from "@/services/order.service";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getManagerContextOrNull();
  if (!ctx) {
    notFound();
  }
  const { id } = await params;
  const order = await getOrder(ctx.restaurantId, id).catch(() => null);
  if (!order) {
    notFound();
  }
  const menu = await getMenu(ctx.restaurantId);
  const isDelivery = order.orderType === "DELIVERY";
  const [delivery, partners] = isDelivery
    ? await Promise.all([
        getOrderDelivery(ctx.restaurantId, order.id),
        listDeliveryPartners(ctx.restaurantId),
      ])
    : [null, []];

  return (
    <>
      <OrderDetail order={order} menu={menu} />
      {isDelivery ? (
        <DeliveryAssignmentCard
          orderId={order.id}
          delivery={delivery}
          partners={partners}
        />
      ) : null}
    </>
  );
}
