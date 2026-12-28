import {
  mergeOrdersIntoTarget,
  moveOrderToTable,
} from "@/repositories/order.repository";
import {
  loadOwnedOrder,
  mapOrder,
  ORDER_NOT_OPEN,
  type OrderContext,
} from "@/services/order.service";
import { resolveTableForOrder } from "@/services/table.service";
import type { OrderDTO } from "@/types/order";

export const CANNOT_MERGE_SELF = "CANNOT_MERGE_SELF";

export const moveOrderTable = async (
  ctx: OrderContext,
  input: { readonly orderId: string; readonly targetTableId: string },
): Promise<OrderDTO> => {
  const order = await loadOwnedOrder(ctx.restaurantId, input.orderId);
  if (order.status !== "OPEN") {
    throw new Error(ORDER_NOT_OPEN);
  }
  const table = await resolveTableForOrder(
    ctx.restaurantId,
    input.targetTableId,
  );
  const updated = await moveOrderToTable(order.id, table.id, table.label);
  return mapOrder(updated);
};

export const mergeOrders = async (
  ctx: OrderContext,
  input: { readonly sourceOrderId: string; readonly targetOrderId: string },
): Promise<OrderDTO> => {
  if (input.sourceOrderId === input.targetOrderId) {
    throw new Error(CANNOT_MERGE_SELF);
  }
  const [source, target] = await Promise.all([
    loadOwnedOrder(ctx.restaurantId, input.sourceOrderId),
    loadOwnedOrder(ctx.restaurantId, input.targetOrderId),
  ]);
  if (source.status !== "OPEN" || target.status !== "OPEN") {
    throw new Error(ORDER_NOT_OPEN);
  }
  const merged = await mergeOrdersIntoTarget(
    source.id,
    target.id,
    target.orderNumber,
    ctx.userId,
  );
  return mapOrder(merged);
};
