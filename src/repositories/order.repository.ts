import type { Order, OrderStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const ORDER_INCLUDE = {
  items: { orderBy: { sortOrder: "asc" }, include: { modifiers: true } },
  payments: true,
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{
  include: typeof ORDER_INCLUDE;
}>;

export type LineState =
  | "UNSENT"
  | "FIRED"
  | "PREPARING"
  | "PREPARED"
  | "SERVED"
  | "VOID";

export type OrderLineSource = "STAFF" | "SELF_ORDER";

export interface OrderLineWriteData {
  menuItemId: string | null;
  variantId: string | null;
  name: string;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  lineNote: string | null;
  taxRate: number;
  taxKind: string;
  taxInclusive: boolean;
  isComp: boolean;
  compReason: string | null;
  state: LineState;
  source: OrderLineSource;
  sortOrder: number;
  modifiers: { modifierId: string | null; name: string; priceDelta: number }[];
}

export interface CreateOrderData {
  restaurantId: string;
  orderNumber: number;
  idempotencyKey: string;
  orderType: "DINE_IN" | "TAKEAWAY" | "DELIVERY";
  tableLabel: string | null;
  tableId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  customerAddress: string | null;
  note: string | null;
  placedById: string | null;
  placedByStaffId: string | null;
  items: OrderLineWriteData[];
}

const lineCreate = (items: OrderLineWriteData[]) => {
  const firedAt = new Date();
  return items.map((it) => ({
    menuItemId: it.menuItemId,
    variantId: it.variantId,
    name: it.name,
    variantName: it.variantName,
    unitPrice: it.unitPrice,
    quantity: it.quantity,
    lineNote: it.lineNote,
    taxRate: it.taxRate,
    taxKind: it.taxKind,
    taxInclusive: it.taxInclusive,
    isComp: it.isComp,
    compReason: it.compReason,
    state: it.state,
    source: it.source,
    firedAt: it.state === "FIRED" ? firedAt : null,
    sortOrder: it.sortOrder,
    modifiers: {
      create: it.modifiers.map((m) => ({
        modifierId: m.modifierId,
        name: m.name,
        priceDelta: m.priceDelta,
      })),
    },
  }));
};

const insertOrder = (
  data: CreateOrderData,
): Promise<OrderWithRelations> =>
  prisma.order.create({
    data: {
      restaurant: { connect: { id: data.restaurantId } },
      orderNumber: data.orderNumber,
      idempotencyKey: data.idempotencyKey,
      orderType: data.orderType,
      tableLabel: data.tableLabel,
      ...(data.tableId ? { table: { connect: { id: data.tableId } } } : {}),
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      customerAddress: data.customerAddress,
      note: data.note,
      placedById: data.placedById,
      placedByStaffId: data.placedByStaffId,
      items: { create: lineCreate(data.items) },
    },
    include: ORDER_INCLUDE,
  });

/** True when `err` is a Prisma unique violation (P2002) on `field`. */
const isUniqueViolationOn = (err: unknown, field: string): boolean => {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; meta?: unknown; message?: string };
  if (e.code !== "P2002") return false;
  const where = `${JSON.stringify(e.meta ?? {})} ${e.message ?? ""}`;
  return where.includes(field);
};

const ORDER_NUMBER_RETRIES = 5;

/**
 * Creates an order. `orderNumber` is computed as max+1 by the caller, so two
 * tills ordering at the same moment can pick the same number; on that unique
 * clash we take the next free number and retry instead of failing the order.
 */
export const createOrder = async (
  data: CreateOrderData,
): Promise<OrderWithRelations> => {
  let attempt: CreateOrderData = data;
  for (let i = 0; ; i++) {
    try {
      return await insertOrder(attempt);
    } catch (err) {
      if (i < ORDER_NUMBER_RETRIES && isUniqueViolationOn(err, "orderNumber")) {
        const next = (await maxOrderNumber(data.restaurantId)) + 1;
        attempt = { ...attempt, orderNumber: Math.max(next, attempt.orderNumber + 1) };
        continue;
      }
      throw err;
    }
  }
};

export const findOrderById = (
  id: string,
): Promise<OrderWithRelations | null> =>
  prisma.order.findUnique({ where: { id }, include: ORDER_INCLUDE });

/** Idempotency keys are scoped per restaurant, so one tenant can never read
 *  back another tenant's order by reusing or guessing its key. */
export const findOrderByIdempotencyKey = (
  restaurantId: string,
  key: string,
): Promise<OrderWithRelations | null> =>
  prisma.order.findUnique({
    where: { restaurantId_idempotencyKey: { restaurantId, idempotencyKey: key } },
    include: ORDER_INCLUDE,
  });

export const findOrderOwnership = (
  id: string,
): Promise<{ restaurantId: string; status: OrderStatus } | null> =>
  prisma.order.findUnique({
    where: { id },
    select: { restaurantId: true, status: true },
  });

export const findOrdersByRestaurant = (
  restaurantId: string,
  statuses: OrderStatus[],
): Promise<OrderWithRelations[]> =>
  prisma.order.findMany({
    where: { restaurantId, deletedAt: null, status: { in: statuses } },
    include: ORDER_INCLUDE,
    orderBy: { createdAt: "desc" },
    take: 100,
  });

/**
 * A guest's own orders: those placed with their verified phone, plus any order
 * on their current table (so they see the full table bill). Most recent first.
 */
export const findOrdersForGuest = (
  restaurantId: string,
  phone: string,
  tableId: string,
  limit: number,
): Promise<OrderWithRelations[]> =>
  prisma.order.findMany({
    where: {
      restaurantId,
      deletedAt: null,
      OR: [{ customerPhone: phone }, { tableId }],
    },
    include: ORDER_INCLUDE,
    orderBy: { createdAt: "desc" },
    take: limit,
  });

export const maxOrderNumber = async (restaurantId: string): Promise<number> => {
  const top = await prisma.order.findFirst({
    where: { restaurantId },
    orderBy: { orderNumber: "desc" },
    select: { orderNumber: true },
  });
  return top?.orderNumber ?? 0;
};

export const addOrderItems = (
  orderId: string,
  items: OrderLineWriteData[],
): Promise<OrderWithRelations> =>
  prisma.order.update({
    where: { id: orderId },
    data: { items: { create: lineCreate(items) } },
    include: ORDER_INCLUDE,
  });

export const fireUnsentItems = async (
  orderId: string,
): Promise<OrderWithRelations> => {
  await prisma.orderItem.updateMany({
    where: { orderId, state: "UNSENT" },
    data: { state: "FIRED", firedAt: new Date() },
  });
  return prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: ORDER_INCLUDE,
  });
};

export const setLineState = async (
  itemId: string,
  state: "SERVED" | "VOID",
  voidReason: string | null = null,
): Promise<void> => {
  await prisma.orderItem.update({
    where: { id: itemId },
    data: { state, voidReason },
  });
};

/** Bulk-advance every line of an order from one state to another (KDS). */
export const advanceLineStates = async (
  orderId: string,
  from: LineState,
  to: LineState,
): Promise<number> => {
  const { count } = await prisma.orderItem.updateMany({
    where: { orderId, state: from },
    data: { state: to },
  });
  return count;
};

export const voidOrder = (
  id: string,
  voidedById: string | null,
  reason: string,
): Promise<Order> =>
  prisma.order.update({
    where: { id },
    data: { status: "VOID", voidedById, voidReason: reason },
  });

export interface SettleData {
  subtotal: number;
  taxTotal: number;
  discountType: "NONE" | "PERCENT" | "FLAT";
  discountValue: number;
  discountReason: string | null;
  discountTotal: number;
  compTotal: number;
  roundOff: number;
  grandTotal: number;
  payments: {
    mode: "CASH" | "UPI" | "CARD" | "OTHER";
    amount: number;
    tendered: number | null;
    reference: string | null;
    receivedById: string | null;
  }[];
}

const settleWithinTx = async (
  tx: Prisma.TransactionClient,
  id: string,
  restaurantId: string,
  data: SettleData,
): Promise<OrderWithRelations> => {
  const seq = await tx.restaurant.update({
    where: { id: restaurantId },
    data: { nextInvoiceSeq: { increment: 1 } },
    select: { nextInvoiceSeq: true },
  });
  const invoiceNumber = seq.nextInvoiceSeq - 1;

  return tx.order.update({
    where: { id },
    data: {
      status: "COMPLETED",
      settledAt: new Date(),
      invoiceNumber,
      subtotal: data.subtotal,
      taxTotal: data.taxTotal,
      discountType: data.discountType,
      discountValue: data.discountValue,
      discountReason: data.discountReason,
      discountTotal: data.discountTotal,
      compTotal: data.compTotal,
      roundOff: data.roundOff,
      grandTotal: data.grandTotal,
      payments: {
        create: data.payments.map((p) => ({
          mode: p.mode,
          amount: p.amount,
          tendered: p.tendered,
          reference: p.reference,
          receivedById: p.receivedById,
        })),
      },
    },
    include: ORDER_INCLUDE,
  });
};

/** Assign the next gap-free invoice number + record settlement, atomically. */
export const settleOrder = (
  id: string,
  restaurantId: string,
  data: SettleData,
): Promise<OrderWithRelations> =>
  prisma.$transaction((tx) => settleWithinTx(tx, id, restaurantId, data));

/**
 * Settle several orders (e.g. all of a table's open tickets) in one
 * transaction. Each order keeps its own sequential invoice number, and the
 * whole batch is all-or-nothing.
 */
export const settleManyOrders = (
  restaurantId: string,
  settlements: readonly { orderId: string; data: SettleData }[],
): Promise<OrderWithRelations[]> =>
  prisma.$transaction(async (tx) => {
    const settled: OrderWithRelations[] = [];
    for (const s of settlements) {
      settled.push(await settleWithinTx(tx, s.orderId, restaurantId, s.data));
    }
    return settled;
  });

export const findSettledOrdersSince = (
  restaurantId: string,
  since: Date,
): Promise<OrderWithRelations[]> =>
  prisma.order.findMany({
    where: { restaurantId, status: "COMPLETED", settledAt: { gte: since } },
    include: ORDER_INCLUDE,
    orderBy: { settledAt: "desc" },
  });

export const countVoidedSince = (
  restaurantId: string,
  since: Date,
): Promise<number> =>
  prisma.order.count({
    where: { restaurantId, status: "VOID", updatedAt: { gte: since } },
  });

/** Sum + count of settled orders in a half-open window [from, to) — for deltas. */
export const aggregateSettledBetween = async (
  restaurantId: string,
  from: Date,
  to: Date,
): Promise<{ sum: number; count: number }> => {
  const result = await prisma.order.aggregate({
    where: {
      restaurantId,
      status: "COMPLETED",
      settledAt: { gte: from, lt: to },
    },
    _sum: { grandTotal: true },
    _count: true,
  });
  return { sum: Number(result._sum.grandTotal ?? 0), count: result._count };
};

/** Move an open order to another dining table (sets orderType to DINE_IN). */
export const moveOrderToTable = (
  orderId: string,
  tableId: string,
  tableLabel: string,
): Promise<OrderWithRelations> =>
  prisma.order.update({
    where: { id: orderId },
    data: {
      orderType: "DINE_IN",
      tableId,
      tableLabel,
    },
    include: ORDER_INCLUDE,
  });

/**
 * Atomically merge all non-void items from a source open order into a target
 * open order, then mark the source order VOID with a clear merge note.
 */
export const mergeOrdersIntoTarget = (
  sourceOrderId: string,
  targetOrderId: string,
  targetOrderNumber: number,
  voidedById: string | null,
): Promise<OrderWithRelations> =>
  prisma.$transaction(async (tx) => {
    const existingCount = await tx.orderItem.count({
      where: { orderId: targetOrderId },
    });
    const sourceItems = await tx.orderItem.findMany({
      where: { orderId: sourceOrderId, state: { not: "VOID" } },
      orderBy: { sortOrder: "asc" },
    });
    for (let i = 0; i < sourceItems.length; i += 1) {
      await tx.orderItem.update({
        where: { id: sourceItems[i].id },
        data: {
          orderId: targetOrderId,
          sortOrder: existingCount + i,
        },
      });
    }
    await tx.order.update({
      where: { id: sourceOrderId },
      data: {
        status: "VOID",
        voidedById,
        voidReason: `Merged into order #${targetOrderNumber}`,
      },
    });
    return tx.order.findUniqueOrThrow({
      where: { id: targetOrderId },
      include: ORDER_INCLUDE,
    });
  });
