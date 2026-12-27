import {
  createPurchaseOrderRepo,
  createSupplier,
  findInventoryAlertsRepo,
  findPurchaseOrdersByRestaurant,
  findSuppliersByRestaurant,
  receivePurchaseOrderTx,
} from "@/repositories/supplier.repository";

export interface SupplierDTO {
  readonly id: string;
  readonly name: string;
  readonly phone: string | null;
  readonly email: string | null;
  readonly gstin: string | null;
  readonly address: string | null;
  readonly notes: string | null;
  readonly isActive: boolean;
}

export interface PurchaseOrderDTO {
  readonly id: string;
  readonly poNumber: string;
  readonly supplierName: string;
  readonly status: string;
  readonly totalAmount: number;
  readonly itemCount: number;
  readonly expectedDate: string | null;
  readonly receivedAt: string | null;
  readonly createdAt: string;
}

export interface InventoryAlertDTO {
  readonly id: string;
  readonly name: string;
  readonly unit: string;
  readonly onHand: number;
  readonly reorderLevel: number | null;
  readonly expiryDate: string | null;
  readonly isLowStock: boolean;
  readonly isExpiringSoon: boolean;
}

export const listSuppliers = async (
  restaurantId: string,
): Promise<SupplierDTO[]> => {
  const rows = await findSuppliersByRestaurant(restaurantId);
  return rows.map((s) => ({
    id: s.id,
    name: s.name,
    phone: s.phone,
    email: s.email,
    gstin: s.gstin,
    address: s.address,
    notes: s.notes,
    isActive: s.isActive,
  }));
};

export const addSupplier = async (
  restaurantId: string,
  input: {
    readonly name: string;
    readonly phone?: string | null;
    readonly email?: string | null;
    readonly gstin?: string | null;
    readonly address?: string | null;
    readonly notes?: string | null;
  },
): Promise<SupplierDTO> => {
  const s = await createSupplier({
    restaurantId,
    name: input.name,
    phone: input.phone?.trim() || null,
    email: input.email?.trim() || null,
    gstin: input.gstin?.trim() || null,
    address: input.address?.trim() || null,
    notes: input.notes?.trim() || null,
  });
  return {
    id: s.id,
    name: s.name,
    phone: s.phone,
    email: s.email,
    gstin: s.gstin,
    address: s.address,
    notes: s.notes,
    isActive: s.isActive,
  };
};

export const listPurchaseOrders = async (
  restaurantId: string,
): Promise<PurchaseOrderDTO[]> => {
  const rows = await findPurchaseOrdersByRestaurant(restaurantId);
  return rows.map((po) => ({
    id: po.id,
    poNumber: po.poNumber,
    supplierName: po.supplier.name,
    status: po.status,
    totalAmount: Number(po.totalAmount),
    itemCount: po.items.length,
    expectedDate: po.expectedDate ? po.expectedDate.toISOString() : null,
    receivedAt: po.receivedAt ? po.receivedAt.toISOString() : null,
    createdAt: po.createdAt.toISOString(),
  }));
};

export const createPurchaseOrder = async (
  restaurantId: string,
  input: {
    readonly supplierId: string;
    readonly notes?: string | null;
    readonly expectedDate?: string | null;
    readonly items: readonly {
      readonly stockItemId: string;
      readonly quantity: number;
      readonly unitCost: number;
    }[];
  },
): Promise<PurchaseOrderDTO> => {
  const poNumber = `PO-${Date.now().toString().slice(-6)}`;
  const items = input.items.map((it) => ({
    stockItemId: it.stockItemId,
    quantity: it.quantity,
    unitCost: it.unitCost,
    lineTotal: Math.round(it.quantity * it.unitCost * 100) / 100,
  }));
  const totalAmount = items.reduce((s, it) => s + it.lineTotal, 0);
  const po = await createPurchaseOrderRepo({
    restaurantId,
    supplierId: input.supplierId,
    poNumber,
    totalAmount: Math.round(totalAmount * 100) / 100,
    notes: input.notes?.trim() || null,
    expectedDate: input.expectedDate ? new Date(input.expectedDate) : null,
    items,
  });
  return {
    id: po.id,
    poNumber: po.poNumber,
    supplierName: po.supplier.name,
    status: po.status,
    totalAmount: Number(po.totalAmount),
    itemCount: po.items.length,
    expectedDate: po.expectedDate ? po.expectedDate.toISOString() : null,
    receivedAt: po.receivedAt ? po.receivedAt.toISOString() : null,
    createdAt: po.createdAt.toISOString(),
  };
};

export const receivePurchaseOrder = async (
  restaurantId: string,
  poId: string,
  receivedById: string | null,
): Promise<PurchaseOrderDTO> => {
  const po = await receivePurchaseOrderTx(restaurantId, poId, receivedById);
  return {
    id: po.id,
    poNumber: po.poNumber,
    supplierName: po.supplier.name,
    status: po.status,
    totalAmount: Number(po.totalAmount),
    itemCount: po.items.length,
    expectedDate: po.expectedDate ? po.expectedDate.toISOString() : null,
    receivedAt: po.receivedAt ? po.receivedAt.toISOString() : null,
    createdAt: po.createdAt.toISOString(),
  };
};

export const listExpiryAndLowStockAlerts = async (
  restaurantId: string,
  daysAhead = 7,
): Promise<InventoryAlertDTO[]> => {
  const cutoff = new Date(Date.now() + daysAhead * 86_400_000);
  const rows = await findInventoryAlertsRepo(restaurantId, cutoff);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    unit: r.unit,
    onHand: Number(r.onHand),
    reorderLevel: r.reorderLevel != null ? Number(r.reorderLevel) : null,
    expiryDate: r.expiryDate ? r.expiryDate.toISOString() : null,
    isLowStock:
      r.reorderLevel != null && Number(r.onHand) <= Number(r.reorderLevel),
    isExpiringSoon: r.expiryDate != null && r.expiryDate <= cutoff,
  }));
};
