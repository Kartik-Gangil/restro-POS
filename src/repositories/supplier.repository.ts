import { prisma } from "@/lib/prisma";

export const findSuppliersByRestaurant = (restaurantId: string) =>
  prisma.supplier.findMany({
    where: { restaurantId },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });

export const createSupplier = (data: {
  readonly restaurantId: string;
  readonly name: string;
  readonly phone: string | null;
  readonly email: string | null;
  readonly gstin: string | null;
  readonly address: string | null;
  readonly notes: string | null;
}) =>
  prisma.supplier.create({
    data: {
      restaurantId: data.restaurantId,
      name: data.name.trim(),
      phone: data.phone,
      email: data.email,
      gstin: data.gstin,
      address: data.address,
      notes: data.notes,
    },
  });

export const findPurchaseOrdersByRestaurant = (restaurantId: string) =>
  prisma.purchaseOrder.findMany({
    where: { restaurantId },
    include: {
      supplier: { select: { id: true, name: true } },
      items: {
        include: {
          stockItem: { select: { id: true, name: true, unit: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

export const createPurchaseOrderRepo = (data: {
  readonly restaurantId: string;
  readonly supplierId: string;
  readonly poNumber: string;
  readonly totalAmount: number;
  readonly notes: string | null;
  readonly expectedDate: Date | null;
  readonly items: readonly {
    readonly stockItemId: string;
    readonly quantity: number;
    readonly unitCost: number;
    readonly lineTotal: number;
  }[];
}) =>
  prisma.purchaseOrder.create({
    data: {
      restaurantId: data.restaurantId,
      supplierId: data.supplierId,
      poNumber: data.poNumber,
      status: "ORDERED",
      totalAmount: data.totalAmount,
      notes: data.notes,
      expectedDate: data.expectedDate,
      items: {
        create: data.items.map((it) => ({
          stockItemId: it.stockItemId,
          quantity: it.quantity,
          unitCost: it.unitCost,
          lineTotal: it.lineTotal,
        })),
      },
    },
    include: {
      supplier: { select: { id: true, name: true } },
      items: {
        include: {
          stockItem: { select: { id: true, name: true, unit: true } },
        },
      },
    },
  });

/**
 * Atomically mark a PO as RECEIVED (GRN), increment StockItem.onHand for each
 * line item, and append a RECEIVE StockMovement row for full auditability.
 */
export const receivePurchaseOrderTx = (
  restaurantId: string,
  poId: string,
  receivedById: string | null,
) =>
  prisma.$transaction(async (tx) => {
    const po = await tx.purchaseOrder.findUnique({
      where: { id: poId },
      include: { items: true },
    });
    if (!po || po.restaurantId !== restaurantId) {
      throw new Error("PO_NOT_FOUND");
    }
    if (po.status === "RECEIVED") {
      throw new Error("PO_ALREADY_RECEIVED");
    }
    for (const item of po.items) {
      const updatedStock = await tx.stockItem.update({
        where: { id: item.stockItemId },
        data: {
          onHand: { increment: item.quantity },
          costPerUnit: item.unitCost,
        },
      });
      await tx.stockMovement.create({
        data: {
          restaurantId,
          stockItemId: item.stockItemId,
          type: "RECEIVE",
          quantity: item.quantity,
          resultingOnHand: updatedStock.onHand,
          reason: `GRN ${po.poNumber}`,
          createdById: receivedById,
        },
      });
    }
    return tx.purchaseOrder.update({
      where: { id: poId },
      data: {
        status: "RECEIVED",
        receivedAt: new Date(),
      },
      include: {
        supplier: { select: { id: true, name: true } },
        items: {
          include: {
            stockItem: { select: { id: true, name: true, unit: true } },
          },
        },
      },
    });
  });

export const findInventoryAlertsRepo = (
  restaurantId: string,
  expiryCutoff: Date,
) =>
  prisma.stockItem.findMany({
    where: {
      restaurantId,
      deletedAt: null,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      unit: true,
      onHand: true,
      reorderLevel: true,
      expiryDate: true,
      supplier: true,
    },
  }).then((rows) =>
    rows.filter((r) => {
      const isLow =
        r.reorderLevel != null && Number(r.onHand) <= Number(r.reorderLevel);
      const isExpiring = r.expiryDate != null && r.expiryDate <= expiryCutoff;
      return isLow || isExpiring;
    }),
  );
