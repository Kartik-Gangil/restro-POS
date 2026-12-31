import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { maxOrderNumber } from "@/repositories/order.repository";

export const CUSTOMER_ORDER_INCLUDE = {
  items: { orderBy: { sortOrder: "asc" }, include: { modifiers: true } },
  payments: true,
  restaurant: {
    select: { id: true, name: true, username: true, logoUrl: true },
  },
  delivery: {
    include: {
      deliveryPartner: {
        select: {
          id: true,
          name: true,
          phone: true,
          photoUrl: true,
          vehicleType: true,
          vehicleNumber: true,
          lastLatitude: true,
          lastLongitude: true,
          lastLocationAt: true,
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

export type CustomerOrderWithRelations = Prisma.OrderGetPayload<{
  include: typeof CUSTOMER_ORDER_INCLUDE;
}>;

export interface CustomerOrderLineWriteData {
  readonly menuItemId: string;
  readonly variantId: string | null;
  readonly name: string;
  readonly variantName: string | null;
  readonly unitPrice: number;
  readonly quantity: number;
  readonly lineNote: string | null;
  readonly taxRate: number;
  readonly taxKind: string;
  readonly taxInclusive: boolean;
  readonly state: "UNSENT" | "FIRED";
  readonly sortOrder: number;
  readonly modifiers: readonly {
    readonly modifierId: string;
    readonly name: string;
    readonly priceDelta: number;
  }[];
}

export interface CreateCustomerOrderRepoData {
  readonly restaurantId: string;
  readonly customerId: string;
  readonly customerAddressId: string | null;
  readonly customerName: string | null;
  readonly customerPhone: string;
  readonly customerAddress: string | null;
  readonly deliverySnapshot: Prisma.InputJsonValue | null;
  readonly idempotencyKey: string;
  readonly orderType: "TAKEAWAY" | "DELIVERY";
  readonly note: string | null;
  readonly subtotal: number;
  readonly taxTotal: number;
  readonly deliveryFee: number;
  readonly roundOff: number;
  readonly grandTotal: number;
  readonly paymentMethod: "ONLINE" | "COD";
  readonly items: readonly CustomerOrderLineWriteData[];
}

export const findCustomerOrderByIdempotencyKey = (
  restaurantId: string,
  idempotencyKey: string,
): Promise<CustomerOrderWithRelations | null> =>
  prisma.order.findUnique({
    where: { restaurantId_idempotencyKey: { restaurantId, idempotencyKey } },
    include: CUSTOMER_ORDER_INCLUDE,
  });

export const findCustomerOrderById = (
  orderId: string,
  customerId: string,
): Promise<CustomerOrderWithRelations | null> =>
  prisma.order.findFirst({
    where: { id: orderId, customerId, deletedAt: null },
    include: CUSTOMER_ORDER_INCLUDE,
  });

export const listCustomerOrders = (
  customerId: string,
  limit = 30,
): Promise<CustomerOrderWithRelations[]> =>
  prisma.order.findMany({
    where: { customerId, deletedAt: null },
    include: CUSTOMER_ORDER_INCLUDE,
    orderBy: { createdAt: "desc" },
    take: limit,
  });

const isOrderNumberCollision = (err: unknown): boolean => {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; meta?: unknown; message?: string };
  if (e.code !== "P2002") return false;
  return `${JSON.stringify(e.meta ?? {})} ${e.message ?? ""}`.includes(
    "orderNumber",
  );
};

export const createCustomerOrderRecord = async (
  data: CreateCustomerOrderRepoData,
): Promise<CustomerOrderWithRelations> => {
  const firedAt = new Date();
  for (let i = 0; ; i++) {
    const orderNumber = (await maxOrderNumber(data.restaurantId)) + 1;
    try {
      return await prisma.order.create({
        data: {
          restaurant: { connect: { id: data.restaurantId } },
          customer: { connect: { id: data.customerId } },
          orderNumber,
          idempotencyKey: data.idempotencyKey,
          orderType: data.orderType,
          customerAddressId: data.customerAddressId,
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          customerAddress: data.customerAddress,
          deliveryFee: data.deliveryFee,
          ...(data.deliverySnapshot !== null
            ? { deliverySnapshot: data.deliverySnapshot }
            : {}),
          note: data.note,
          subtotal: data.subtotal,
          taxTotal: data.taxTotal,
          roundOff: data.roundOff,
          grandTotal: data.grandTotal,
          items: {
            create: data.items.map((it) => ({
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
              isComp: false,
              state: it.state,
              source: "CUSTOMER_APP",
              firedAt: it.state === "FIRED" ? firedAt : null,
              sortOrder: it.sortOrder,
              modifiers: {
                create: it.modifiers.map((m) => ({
                  modifierId: m.modifierId,
                  name: m.name,
                  priceDelta: m.priceDelta,
                })),
              },
            })),
          },
          ...(data.orderType === "DELIVERY"
            ? {
                delivery: {
                  create: {
                    restaurantId: data.restaurantId,
                    status: "UNASSIGNED",
                  },
                },
              }
            : {}),
          payments: {
            create: {
              mode: data.paymentMethod === "COD" ? "CASH" : "UPI",
              amount: data.grandTotal,
              provider: data.paymentMethod === "COD" ? "MANUAL" : "RAZORPAY",
              status: "PENDING",
            },
          },
        },
        include: CUSTOMER_ORDER_INCLUDE,
      });
    } catch (err) {
      if (i < 5 && isOrderNumberCollision(err)) {
        continue;
      }
      throw err;
    }
  }
};
