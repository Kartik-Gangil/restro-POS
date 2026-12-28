import { prisma } from "@/lib/prisma";
import {
  ORDER_INCLUDE,
  type OrderWithRelations,
} from "@/repositories/order.repository";

/** Fetch settled (COMPLETED) orders whose settledAt falls in [from, to). */
export const findSettledOrdersInRange = (
  restaurantId: string,
  from: Date,
  to: Date,
): Promise<OrderWithRelations[]> =>
  prisma.order.findMany({
    where: {
      restaurantId,
      deletedAt: null,
      status: "COMPLETED",
      settledAt: { gte: from, lt: to },
    },
    include: ORDER_INCLUDE,
    orderBy: { settledAt: "asc" },
  });

/** Fetch voided orders whose updatedAt falls in [from, to). */
export const findVoidedOrdersInRange = (
  restaurantId: string,
  from: Date,
  to: Date,
): Promise<OrderWithRelations[]> =>
  prisma.order.findMany({
    where: {
      restaurantId,
      deletedAt: null,
      status: "VOID",
      updatedAt: { gte: from, lt: to },
    },
    include: ORDER_INCLUDE,
    orderBy: { updatedAt: "desc" },
  });
