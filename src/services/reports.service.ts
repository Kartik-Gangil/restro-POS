import { istMidnight, istParts } from "@/services/dashboard.service";
import type { OrderWithRelations } from "@/repositories/order.repository";
import {
  findSettledOrdersInRange,
  findVoidedOrdersInRange,
} from "@/repositories/reports.repository";

const round2 = (n: number): number =>
  Math.round((n + Number.EPSILON) * 100) / 100;
const num = (v: unknown): number => Number(v);
const pad = (n: number): string => String(n).padStart(2, "0");

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 366;
const DAY_MS = 86_400_000;

export type ReportExportType = "sales" | "items" | "gst" | "voids";

export interface ReportDateRange {
  readonly from: string;
  readonly to: string;
}

export interface ReportSummaryMetrics {
  readonly ordersCount: number;
  readonly grossSubtotal: number;
  readonly discountTotal: number;
  readonly compTotal: number;
  readonly taxableValue: number;
  readonly taxTotal: number;
  readonly cgst: number;
  readonly sgst: number;
  readonly deliveryFeeTotal: number;
  readonly roundOffTotal: number;
  readonly grandTotal: number;
  readonly aov: number;
  readonly cashTotal: number;
  readonly upiTotal: number;
  readonly cardTotal: number;
  readonly otherTotal: number;
  readonly voidedCount: number;
}

export interface ReportPaymentMixRow {
  readonly mode: string;
  readonly amount: number;
  readonly count: number;
}

export interface ReportOrderTypeRow {
  readonly type: string;
  readonly orders: number;
  readonly sales: number;
}

export interface ReportDailyRow {
  readonly date: string;
  readonly orders: number;
  readonly subtotal: number;
  readonly discount: number;
  readonly tax: number;
  readonly sales: number;
}

export interface ReportItemRow {
  readonly name: string;
  readonly quantity: number;
  readonly revenue: number;
}

export interface ReportGstRow {
  readonly taxRate: number;
  readonly taxKind: string;
  readonly taxableAmount: number;
  readonly taxAmount: number;
  readonly cgst: number;
  readonly sgst: number;
}

export interface ReportVoidRow {
  readonly orderNumber: number;
  readonly orderType: string;
  readonly voidReason: string | null;
  readonly updatedAt: string;
  readonly itemCount: number;
}

export interface ReportsSummaryDTO {
  readonly range: ReportDateRange;
  readonly summary: ReportSummaryMetrics;
  readonly paymentMix: readonly ReportPaymentMixRow[];
  readonly orderTypeBreakdown: readonly ReportOrderTypeRow[];
  readonly dailyBreakdown: readonly ReportDailyRow[];
  readonly topItems: readonly ReportItemRow[];
  readonly gstBreakdown: readonly ReportGstRow[];
  readonly voidedOrders: readonly ReportVoidRow[];
}

const formatIstDate = (d: Date): string => {
  const p = istParts(d);
  return `${p.y}-${pad(p.m)}-${pad(p.day)}`;
};

const parseIstDateStart = (dateStr: string): Date | null => {
  if (!DATE_RE.test(dateStr)) return null;
  const [yStr, mStr, dStr] = dateStr.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const day = Number(dStr);
  if (
    !Number.isInteger(y) ||
    !Number.isInteger(m) ||
    !Number.isInteger(day) ||
    m < 1 ||
    m > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }
  return istMidnight(y, m, day);
};

export const resolveReportDateRange = (
  fromInput?: string | null,
  toInput?: string | null,
  now: Date = new Date(),
): { from: string; to: string; startUtc: Date; endUtcExclusive: Date } => {
  const todayStr = formatIstDate(now);
  const rawFrom = fromInput && DATE_RE.test(fromInput) ? fromInput : todayStr;
  const rawTo = toInput && DATE_RE.test(toInput) ? toInput : rawFrom;

  let startUtc = parseIstDateStart(rawFrom) ?? parseIstDateStart(todayStr)!;
  let endStartUtc = parseIstDateStart(rawTo) ?? startUtc;

  if (endStartUtc.getTime() < startUtc.getTime()) {
    const tmp = startUtc;
    startUtc = endStartUtc;
    endStartUtc = tmp;
  }

  const maxEnd = startUtc.getTime() + (MAX_RANGE_DAYS - 1) * DAY_MS;
  if (endStartUtc.getTime() > maxEnd) {
    endStartUtc = new Date(maxEnd);
  }

  return {
    from: formatIstDate(startUtc),
    to: formatIstDate(endStartUtc),
    startUtc,
    endUtcExclusive: new Date(endStartUtc.getTime() + DAY_MS),
  };
};

const computeLineBase = (item: OrderWithRelations["items"][number]): number => {
  const modDelta = item.modifiers.reduce(
    (sum, m) => sum + num(m.priceDelta),
    0,
  );
  return (num(item.unitPrice) + modDelta) * item.quantity;
};

/** Compute Day-End Summary, GST slabs, payment mix, item sales & void audit. */
export const getReportsSummary = async (
  restaurantId: string,
  fromInput?: string | null,
  toInput?: string | null,
  now: Date = new Date(),
): Promise<ReportsSummaryDTO> => {
  const range = resolveReportDateRange(fromInput, toInput, now);
  const [settled, voided] = await Promise.all([
    findSettledOrdersInRange(
      restaurantId,
      range.startUtc,
      range.endUtcExclusive,
    ),
    findVoidedOrdersInRange(
      restaurantId,
      range.startUtc,
      range.endUtcExclusive,
    ),
  ]);

  let grossSubtotal = 0;
  let discountTotal = 0;
  let compTotal = 0;
  let taxTotal = 0;
  let deliveryFeeTotal = 0;
  let roundOffTotal = 0;
  let grandTotal = 0;
  let cashTotal = 0;
  let upiTotal = 0;
  let cardTotal = 0;
  let otherTotal = 0;

  const payMap = new Map<string, { amount: number; count: number }>();
  const typeMap = new Map<string, { orders: number; sales: number }>();
  const dailyMap = new Map<
    string,
    {
      orders: number;
      subtotal: number;
      discount: number;
      tax: number;
      sales: number;
    }
  >();
  const itemMap = new Map<string, { quantity: number; revenue: number }>();
  const gstMap = new Map<
    string,
    { taxRate: number; taxKind: string; taxableAmount: number; taxAmount: number }
  >();

  for (const order of settled) {
    const oSubtotal = num(order.subtotal);
    const oDiscount = num(order.discountTotal);
    const oComp = num(order.compTotal);
    const oTax = num(order.taxTotal);
    const oDelivery = num(order.deliveryFee);
    const oRoundOff = num(order.roundOff);
    const oGrand = num(order.grandTotal);

    grossSubtotal += oSubtotal;
    discountTotal += oDiscount;
    compTotal += oComp;
    taxTotal += oTax;
    deliveryFeeTotal += oDelivery;
    roundOffTotal += oRoundOff;
    grandTotal += oGrand;

    for (const p of order.payments) {
      const amount = num(p.amount);
      const prev = payMap.get(p.mode) ?? { amount: 0, count: 0 };
      payMap.set(p.mode, {
        amount: prev.amount + amount,
        count: prev.count + 1,
      });
      if (p.mode === "CASH") cashTotal += amount;
      else if (p.mode === "UPI") upiTotal += amount;
      else if (p.mode === "CARD") cardTotal += amount;
      else otherTotal += amount;
    }

    const prevType = typeMap.get(order.orderType) ?? { orders: 0, sales: 0 };
    typeMap.set(order.orderType, {
      orders: prevType.orders + 1,
      sales: prevType.sales + oGrand,
    });

    if (order.settledAt) {
      const dayKey = formatIstDate(order.settledAt);
      const prevDay = dailyMap.get(dayKey) ?? {
        orders: 0,
        subtotal: 0,
        discount: 0,
        tax: 0,
        sales: 0,
      };
      dailyMap.set(dayKey, {
        orders: prevDay.orders + 1,
        subtotal: prevDay.subtotal + oSubtotal,
        discount: prevDay.discount + oDiscount,
        tax: prevDay.tax + oTax,
        sales: prevDay.sales + oGrand,
      });
    }

    for (const item of order.items) {
      if (item.state === "VOID") continue;
      const lineGross = computeLineBase(item);
      const effectiveLine = item.isComp ? 0 : lineGross;
      const prevItem = itemMap.get(item.name) ?? { quantity: 0, revenue: 0 };
      itemMap.set(item.name, {
        quantity: prevItem.quantity + item.quantity,
        revenue: prevItem.revenue + effectiveLine,
      });

      const rate = num(item.taxRate);
      const kind = item.taxKind || "NONE";
      const gstKey = `${kind}:${rate}`;
      const taxable = item.isComp
        ? 0
        : item.taxInclusive && rate > 0
          ? lineGross / (1 + rate / 100)
          : lineGross;
      const lineTax = item.isComp
        ? 0
        : item.taxInclusive && rate > 0
          ? lineGross - taxable
          : (taxable * rate) / 100;
      const prevGst = gstMap.get(gstKey) ?? {
        taxRate: rate,
        taxKind: kind,
        taxableAmount: 0,
        taxAmount: 0,
      };
      gstMap.set(gstKey, {
        taxRate: rate,
        taxKind: kind,
        taxableAmount: prevGst.taxableAmount + taxable,
        taxAmount: prevGst.taxAmount + lineTax,
      });
    }
  }

  const ordersCount = settled.length;
  const taxableValue = round2(
    Math.max(0, grossSubtotal - discountTotal - compTotal),
  );
  const roundedTax = round2(taxTotal);
  const cgst = round2(roundedTax / 2);
  const sgst = round2(roundedTax - cgst);

  const paymentMix: ReportPaymentMixRow[] = (
    ["CASH", "UPI", "CARD", "OTHER"] as const
  ).map((mode) => {
    const entry = payMap.get(mode) ?? { amount: 0, count: 0 };
    return { mode, amount: round2(entry.amount), count: entry.count };
  });

  const orderTypeBreakdown: ReportOrderTypeRow[] = (
    ["DINE_IN", "TAKEAWAY", "DELIVERY"] as const
  ).map((type) => {
    const entry = typeMap.get(type) ?? { orders: 0, sales: 0 };
    return { type, orders: entry.orders, sales: round2(entry.sales) };
  });

  const dailyBreakdown: ReportDailyRow[] = [...dailyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, row]) => ({
      date,
      orders: row.orders,
      subtotal: round2(row.subtotal),
      discount: round2(row.discount),
      tax: round2(row.tax),
      sales: round2(row.sales),
    }));

  const topItems: ReportItemRow[] = [...itemMap.entries()]
    .map(([name, row]) => ({
      name,
      quantity: row.quantity,
      revenue: round2(row.revenue),
    }))
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
    .slice(0, 50);

  const gstBreakdown: ReportGstRow[] = [...gstMap.values()]
    .sort((a, b) => a.taxRate - b.taxRate || a.taxKind.localeCompare(b.taxKind))
    .map((row) => {
      const taxAmt = round2(row.taxAmount);
      const half = round2(taxAmt / 2);
      return {
        taxRate: row.taxRate,
        taxKind: row.taxKind,
        taxableAmount: round2(row.taxableAmount),
        taxAmount: taxAmt,
        cgst: half,
        sgst: round2(taxAmt - half),
      };
    });

  const voidedOrders: ReportVoidRow[] = voided.map((o) => ({
    orderNumber: o.orderNumber,
    orderType: o.orderType,
    voidReason: o.voidReason,
    updatedAt: o.updatedAt.toISOString(),
    itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
  }));

  return {
    range: { from: range.from, to: range.to },
    summary: {
      ordersCount,
      grossSubtotal: round2(grossSubtotal),
      discountTotal: round2(discountTotal),
      compTotal: round2(compTotal),
      taxableValue,
      taxTotal: roundedTax,
      cgst,
      sgst,
      deliveryFeeTotal: round2(deliveryFeeTotal),
      roundOffTotal: round2(roundOffTotal),
      grandTotal: round2(grandTotal),
      aov: ordersCount > 0 ? round2(grandTotal / ordersCount) : 0,
      cashTotal: round2(cashTotal),
      upiTotal: round2(upiTotal),
      cardTotal: round2(cardTotal),
      otherTotal: round2(otherTotal),
      voidedCount: voidedOrders.length,
    },
    paymentMix,
    orderTypeBreakdown,
    dailyBreakdown,
    topItems,
    gstBreakdown,
    voidedOrders,
  };
};

const csvCell = (value: string | number | null | undefined): string => {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const csvRow = (
  values: readonly (string | number | null | undefined)[],
): string => values.map(csvCell).join(",");

export const formatReportsCsv = (
  report: ReportsSummaryDTO,
  type: ReportExportType,
): string => {
  if (type === "items") {
    return [
      csvRow(["Item Name", "Quantity Sold", "Revenue (INR)"]),
      ...report.topItems.map((r) =>
        csvRow([r.name, r.quantity, r.revenue.toFixed(2)]),
      ),
    ].join("\n");
  }
  if (type === "gst") {
    return [
      csvRow([
        "Tax Kind",
        "Tax Rate (%)",
        "Taxable Amount (INR)",
        "CGST (INR)",
        "SGST (INR)",
        "Total Tax (INR)",
      ]),
      ...report.gstBreakdown.map((r) =>
        csvRow([
          r.taxKind,
          r.taxRate.toFixed(2),
          r.taxableAmount.toFixed(2),
          r.cgst.toFixed(2),
          r.sgst.toFixed(2),
          r.taxAmount.toFixed(2),
        ]),
      ),
    ].join("\n");
  }
  if (type === "voids") {
    return [
      csvRow([
        "Order #",
        "Order Type",
        "Item Count",
        "Void Reason",
        "Updated At (ISO)",
      ]),
      ...report.voidedOrders.map((r) =>
        csvRow([
          r.orderNumber,
          r.orderType,
          r.itemCount,
          r.voidReason ?? "",
          r.updatedAt,
        ]),
      ),
    ].join("\n");
  }
  return [
    csvRow([
      "Date (IST)",
      "Orders",
      "Subtotal (INR)",
      "Discount (INR)",
      "Tax (INR)",
      "Net Sales (INR)",
    ]),
    ...report.dailyBreakdown.map((r) =>
      csvRow([
        r.date,
        r.orders,
        r.subtotal.toFixed(2),
        r.discount.toFixed(2),
        r.tax.toFixed(2),
        r.sales.toFixed(2),
      ]),
    ),
  ].join("\n");
};
