import type { Prisma } from "@/generated/prisma/client";
import { deriveDeliveryOtp } from "@/lib/delivery-otp";
import { HttpError } from "@/lib/http-error";
import type {
  CustomerCreateOrderInput,
  CustomerOrderLineInput,
  CustomerOrderQuoteInput,
} from "@/lib/validators/customer-orders";
import { findCustomerAddressById } from "@/repositories/customer-address.repository";
import { findCustomerById } from "@/repositories/customer.repository";
import {
  createCustomerOrderRecord,
  findCustomerOrderById,
  findCustomerOrderByIdempotencyKey,
  listCustomerOrders,
  type CustomerOrderLineWriteData,
  type CustomerOrderWithRelations,
} from "@/repositories/customer-order.repository";
import { findRestaurantById } from "@/repositories/restaurant.repository";
import { computeBill, type BillLineInput } from "@/services/billing";
import { getMenu } from "@/services/menu-item.service";
import type { MenuDTO } from "@/types/menu";

const ACTIVE_DELIVERY_OTP_STATUSES = new Set([
  "ASSIGNED",
  "ACCEPTED",
  "PICKED_UP",
  "OUT_FOR_DELIVERY",
]);

const num = (v: unknown): number => Number(v);
const round2 = (n: number): number =>
  Math.round((n + Number.EPSILON) * 100) / 100;

interface PricedLinesResult {
  readonly billLines: BillLineInput[];
  readonly writeLines: CustomerOrderLineWriteData[];
}

const priceOrderLines = (
  menu: MenuDTO,
  lines: readonly CustomerOrderLineInput[],
  initialState: "UNSENT" | "FIRED",
): PricedLinesResult => {
  const itemsById = new Map(menu.items.map((i) => [i.id, i]));
  const billLines: BillLineInput[] = [];
  const writeLines: CustomerOrderLineWriteData[] = [];

  lines.forEach((line, idx) => {
    const item = itemsById.get(line.menuItemId);
    if (!item) {
      throw new HttpError(404, "MENU_ITEM_NOT_FOUND", "Menu item not found.");
    }
    if (!item.available) {
      throw new HttpError(
        409,
        "ITEM_UNAVAILABLE",
        `${item.name} is currently unavailable.`,
      );
    }

    const variant = line.variantId
      ? item.variants.find((v) => v.id === line.variantId)
      : undefined;
    if (line.variantId && !variant) {
      throw new HttpError(404, "VARIANT_NOT_FOUND", "Variant not found.");
    }

    const modsById = new Map(
      item.modifierGroups.flatMap((g) => g.modifiers).map((m) => [m.id, m]),
    );
    const modifiers = line.modifierIds.map((id) => {
      const m = modsById.get(id);
      if (!m) {
        throw new HttpError(404, "MODIFIER_NOT_FOUND", "Modifier not found.");
      }
      return { modifierId: m.id, name: m.name, priceDelta: m.priceDelta };
    });

    const unitPrice = variant ? variant.price : item.price;
    const modifiersDelta = modifiers.reduce((s, m) => s + m.priceDelta, 0);

    billLines.push({
      unitPrice,
      modifiersDelta,
      quantity: line.quantity,
      taxRate: item.tax.rate,
      taxInclusive: item.tax.inclusive,
      isComp: false,
    });

    writeLines.push({
      menuItemId: item.id,
      variantId: variant?.id ?? null,
      name: item.name,
      variantName: variant?.name ?? null,
      unitPrice,
      quantity: line.quantity,
      lineNote: line.lineNote ?? null,
      taxRate: item.tax.rate,
      taxKind: item.tax.kind,
      taxInclusive: item.tax.inclusive,
      state: initialState,
      sortOrder: idx,
      modifiers,
    });
  });

  return { billLines, writeLines };
};

const validateRestaurantForOrder = async (
  restaurantId: string,
  orderType: "TAKEAWAY" | "DELIVERY",
) => {
  const restaurant = await findRestaurantById(restaurantId);
  if (!restaurant || restaurant.deletedAt || !restaurant.isActive) {
    throw new HttpError(404, "RESTAURANT_NOT_FOUND", "Restaurant not found.");
  }
  if (orderType === "DELIVERY" && !restaurant.serviceDelivery) {
    throw new HttpError(
      403,
      "DELIVERY_DISABLED",
      "Delivery is not enabled for this restaurant.",
    );
  }
  if (orderType === "TAKEAWAY" && !restaurant.serviceTakeaway) {
    throw new HttpError(
      403,
      "TAKEAWAY_DISABLED",
      "Takeaway is not enabled for this restaurant.",
    );
  }
  return restaurant;
};

export const quoteCustomerOrder = async (input: CustomerOrderQuoteInput) => {
  const restaurant = await validateRestaurantForOrder(
    input.restaurantId,
    input.orderType,
  );
  const menu = await getMenu(restaurant.id);
  const { billLines, writeLines } = priceOrderLines(
    menu,
    input.items,
    "UNSENT",
  );
  const bill = computeBill(billLines);

  const minDeliveryOrder =
    restaurant.minDeliveryOrder !== null
      ? num(restaurant.minDeliveryOrder)
      : 0;
  if (input.orderType === "DELIVERY" && bill.grandTotal < minDeliveryOrder) {
    throw new HttpError(
      400,
      "BELOW_MIN_ORDER",
      `Minimum delivery order amount is ₹${minDeliveryOrder}.`,
    );
  }

  const deliveryFee =
    input.orderType === "DELIVERY" && restaurant.deliveryFeeFlat !== null
      ? round2(num(restaurant.deliveryFeeFlat))
      : 0;
  const grandTotal = round2(bill.grandTotal + deliveryFee);

  return {
    restaurantId: restaurant.id,
    orderType: input.orderType,
    subtotal: bill.subtotal,
    taxTotal: bill.taxTotal,
    deliveryFee,
    roundOff: bill.roundOff,
    grandTotal,
    minDeliveryOrder:
      restaurant.minDeliveryOrder !== null ? minDeliveryOrder : null,
    lines: writeLines.map((line, i) => ({
      menuItemId: line.menuItemId,
      name: line.name,
      variantName: line.variantName,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      modifiers: line.modifiers,
      taxRate: line.taxRate,
      taxInclusive: line.taxInclusive,
      lineTotal: bill.lines[i]?.total ?? 0,
    })),
  };
};

const formatCustomerOrder = (o: CustomerOrderWithRelations) => ({
  id: o.id,
  orderNumber: o.orderNumber,
  orderType: o.orderType,
  status: o.status,
  customerName: o.customerName,
  customerPhone: o.customerPhone,
  customerAddress: o.customerAddress,
  note: o.note,
  subtotal: num(o.subtotal),
  taxTotal: num(o.taxTotal),
  deliveryFee: num(o.deliveryFee),
  roundOff: num(o.roundOff),
  grandTotal: num(o.grandTotal),
  createdAt: o.createdAt.toISOString(),
  restaurant: o.restaurant,
  items: o.items.map((it) => ({
    id: it.id,
    name: it.name,
    variantName: it.variantName,
    unitPrice: num(it.unitPrice),
    quantity: it.quantity,
    lineNote: it.lineNote,
    state: it.state,
    modifiers: it.modifiers.map((m) => ({
      id: m.id,
      name: m.name,
      priceDelta: num(m.priceDelta),
    })),
  })),
  payments: o.payments.map((p) => ({
    id: p.id,
    mode: p.mode,
    provider: p.provider,
    status: p.status,
    amount: num(p.amount),
    paidAt: p.paidAt ? p.paidAt.toISOString() : null,
  })),
  delivery: o.delivery
    ? {
        id: o.delivery.id,
        status: o.delivery.status,
        deliveryOtp:
          o.delivery.deliveryOtpHash &&
          o.delivery.deliveryOtpSentAt &&
          ACTIVE_DELIVERY_OTP_STATUSES.has(o.delivery.status)
            ? deriveDeliveryOtp(o.id, o.delivery.deliveryOtpSentAt)
            : null,
        estimatedMinutes: o.delivery.estimatedMinutes,
        assignedAt: o.delivery.assignedAt?.toISOString() ?? null,
        pickedUpAt: o.delivery.pickedUpAt?.toISOString() ?? null,
        outForDeliveryAt: o.delivery.outForDeliveryAt?.toISOString() ?? null,
        deliveredAt: o.delivery.deliveredAt?.toISOString() ?? null,
        rider: o.delivery.deliveryPartner
          ? {
              id: o.delivery.deliveryPartner.id,
              name: o.delivery.deliveryPartner.name,
              phone: o.delivery.deliveryPartner.phone,
              photoUrl: o.delivery.deliveryPartner.photoUrl,
              vehicleType: o.delivery.deliveryPartner.vehicleType,
              vehicleNumber: o.delivery.deliveryPartner.vehicleNumber,
              lastLatitude: o.delivery.deliveryPartner.lastLatitude,
              lastLongitude: o.delivery.deliveryPartner.lastLongitude,
              lastLocationAt:
                o.delivery.deliveryPartner.lastLocationAt?.toISOString() ??
                null,
            }
          : null,
      }
    : null,
});

export const placeCustomerOrder = async (
  customerId: string,
  input: CustomerCreateOrderInput,
) => {
  const existing = await findCustomerOrderByIdempotencyKey(
    input.restaurantId,
    input.idempotencyKey,
  );
  if (existing) {
    if (existing.customerId !== customerId) {
      throw new HttpError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "Idempotency key already used.",
      );
    }
    return formatCustomerOrder(existing);
  }

  const customer = await findCustomerById(customerId);
  if (!customer || !customer.isActive) {
    throw new HttpError(404, "CUSTOMER_NOT_FOUND", "Customer not found.");
  }

  const restaurant = await validateRestaurantForOrder(
    input.restaurantId,
    input.orderType,
  );

  let addressText: string | null = null;
  let addressId: string | null = null;
  let deliverySnapshot: Prisma.InputJsonValue | null = null;

  if (input.orderType === "DELIVERY") {
    if (!input.addressId) {
      throw new HttpError(
        400,
        "ADDRESS_REQUIRED",
        "A delivery address is required for delivery orders.",
      );
    }
    const address = await findCustomerAddressById(input.addressId, customerId);
    if (!address) {
      throw new HttpError(404, "ADDRESS_NOT_FOUND", "Address not found.");
    }
    addressId = address.id;
    addressText = [
      address.addressLine1,
      address.addressLine2,
      address.landmark,
      address.city,
      address.state,
      address.postalCode,
    ]
      .filter((part): part is string => Boolean(part && part.trim()))
      .join(", ");
    deliverySnapshot = {
      label: address.label,
      recipientName: address.recipientName ?? customer.name,
      recipientPhone: address.recipientPhone ?? customer.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2,
      landmark: address.landmark,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      latitude: address.latitude,
      longitude: address.longitude,
    };
  }

  const menu = await getMenu(restaurant.id);
  const initialState: "UNSENT" | "FIRED" =
    input.paymentMethod === "COD" ? "FIRED" : "UNSENT";
  const { billLines, writeLines } = priceOrderLines(
    menu,
    input.items,
    initialState,
  );
  const bill = computeBill(billLines);

  const minDeliveryOrder =
    restaurant.minDeliveryOrder !== null
      ? num(restaurant.minDeliveryOrder)
      : 0;
  if (input.orderType === "DELIVERY" && bill.grandTotal < minDeliveryOrder) {
    throw new HttpError(
      400,
      "BELOW_MIN_ORDER",
      `Minimum delivery order amount is ₹${minDeliveryOrder}.`,
    );
  }

  const deliveryFee =
    input.orderType === "DELIVERY" && restaurant.deliveryFeeFlat !== null
      ? round2(num(restaurant.deliveryFeeFlat))
      : 0;
  const grandTotal = round2(bill.grandTotal + deliveryFee);

  const order = await createCustomerOrderRecord({
    restaurantId: restaurant.id,
    customerId: customer.id,
    customerAddressId: addressId,
    customerName: customer.name,
    customerPhone: customer.phone,
    customerAddress: addressText,
    deliverySnapshot,
    idempotencyKey: input.idempotencyKey,
    orderType: input.orderType,
    note: input.note ?? null,
    subtotal: bill.subtotal,
    taxTotal: bill.taxTotal,
    deliveryFee,
    roundOff: bill.roundOff,
    grandTotal,
    paymentMethod: input.paymentMethod,
    items: writeLines,
  });

  return formatCustomerOrder(order);
};

export const getCustomerOrders = async (customerId: string) => {
  const orders = await listCustomerOrders(customerId);
  return orders.map(formatCustomerOrder);
};

export const getCustomerOrderDetail = async (
  customerId: string,
  orderId: string,
) => {
  const order = await findCustomerOrderById(orderId, customerId);
  if (!order) {
    throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found.");
  }
  return formatCustomerOrder(order);
};
