import { prisma } from "@/lib/prisma";
import { ORDER_INCLUDE, type OrderWithRelations } from "@/repositories/order.repository";

const IST_OFFSET_MS = 330 * 60 * 1000;

export const istDayBounds = (from: string, to: string): { fromDate: Date; toDate: Date } => {
  const fromDate = new Date(`${from}T00:00:00+05:30`);
  const toDate = new Date(`${to}T23:59:59.999+05:30`);
  return { fromDate, toDate };
};

const formatIstYmdCompact = (date: Date): string => {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
};

const formatIstYmdDash = (date: Date): string => {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const escXml = (s: string): string =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

const escCsv = (v: string | number | null | undefined): string => {
  const s = v == null ? "" : String(v);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
};

const ledgerNameForMode = (mode: string): string => {
  if (mode === "CASH") return "Cash";
  if (mode === "UPI") return "UPI Bank";
  if (mode === "CARD") return "Card Bank";
  return "Other Receipts";
};

export interface TallyExportSummary {
  readonly from: string;
  readonly to: string;
  readonly vouchersCount: number;
  readonly taxableTotal: number;
  readonly cgstTotal: number;
  readonly sgstTotal: number;
  readonly discountTotal: number;
  readonly grandTotal: number;
}

export const loadSettledOrdersForExport = async (
  restaurantId: string,
  from: string,
  to: string,
): Promise<OrderWithRelations[]> => {
  const { fromDate, toDate } = istDayBounds(from, to);
  return prisma.order.findMany({
    where: {
      restaurantId,
      status: "COMPLETED",
      deletedAt: null,
      settledAt: { gte: fromDate, lte: toDate },
    },
    include: ORDER_INCLUDE,
    orderBy: { settledAt: "asc" },
  });
};

export const summarizeForTally = (
  orders: readonly OrderWithRelations[],
  from: string,
  to: string,
): TallyExportSummary => {
  let taxableTotal = 0;
  let taxTotal = 0;
  let discountTotal = 0;
  let grandTotal = 0;
  for (const o of orders) {
    taxableTotal += Number(o.subtotal) - Number(o.discountTotal) - Number(o.compTotal);
    taxTotal += Number(o.taxTotal);
    discountTotal += Number(o.discountTotal);
    grandTotal += Number(o.grandTotal);
  }
  const round2 = (n: number): number => Math.round(n * 100) / 100;
  const halfTax = round2(taxTotal / 2);
  return {
    from,
    to,
    vouchersCount: orders.length,
    taxableTotal: round2(Math.max(taxableTotal, 0)),
    cgstTotal: halfTax,
    sgstTotal: round2(taxTotal - halfTax),
    discountTotal: round2(discountTotal),
    grandTotal: round2(grandTotal),
  };
};

export const buildTallyXml = (orders: readonly OrderWithRelations[]): string => {
  const messages = orders.map((o) => {
    const settled = o.settledAt ?? o.createdAt;
    const dateStr = formatIstYmdCompact(settled);
    const vchNum = o.invoiceNumber != null ? `INV-${o.invoiceNumber}` : `ORD-${o.orderNumber}`;
    const grand = Number(o.grandTotal);
    const tax = Number(o.taxTotal);
    const cgst = Math.round((tax / 2) * 100) / 100;
    const sgst = Math.round((tax - cgst) * 100) / 100;
    const roundOff = Number(o.roundOff);
    const salesAmount = Math.round((grand - tax - roundOff) * 100) / 100;
    const partyName = o.payments.length > 0 ? ledgerNameForMode(o.payments[0].mode) : "Cash";

    const debitEntries =
      o.payments.length > 0
        ? o.payments.map(
            (p) => `            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${escXml(ledgerNameForMode(p.mode))}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${Number(p.amount).toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`,
          )
        : [
            `            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Cash</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${grand.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`,
          ];

    const roundOffEntry =
      Math.abs(roundOff) >= 0.01
        ? `            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Round Off</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${roundOff.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`
        : "";

    return `        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Sales" ACTION="Create">
            <DATE>${dateStr}</DATE>
            <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${escXml(vchNum)}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${escXml(partyName)}</PARTYLEDGERNAME>
            <NARRATION>${escXml(`POS ${o.orderType} Order #${o.orderNumber}`)}</NARRATION>
${debitEntries.join("\n")}
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Restaurant Sales</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${salesAmount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output CGST</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${cgst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output SGST</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${sgst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
${roundOffEntry}
          </VOUCHER>
        </TALLYMESSAGE>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
      </REQUESTDESC>
      <REQUESTDATA>
${messages.join("\n")}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>
`;
};

export const buildSalesRegisterCsv = (orders: readonly OrderWithRelations[]): string => {
  const header = [
    "InvoiceNumber",
    "OrderNumber",
    "DateIST",
    "OrderType",
    "CustomerName",
    "Subtotal",
    "Discount",
    "Comp",
    "TaxableValue",
    "CGST",
    "SGST",
    "TotalGST",
    "DeliveryFee",
    "RoundOff",
    "GrandTotal",
    "PaymentModes",
  ].join(",");

  const rows = orders.map((o) => {
    const settled = o.settledAt ?? o.createdAt;
    const tax = Number(o.taxTotal);
    const cgst = Math.round((tax / 2) * 100) / 100;
    const sgst = Math.round((tax - cgst) * 100) / 100;
    const taxable = Math.max(
      Number(o.subtotal) - Number(o.discountTotal) - Number(o.compTotal),
      0,
    );
    const modes = o.payments.map((p) => `${p.mode}:${Number(p.amount).toFixed(2)}`).join("|");
    return [
      o.invoiceNumber != null ? `INV-${o.invoiceNumber}` : `ORD-${o.orderNumber}`,
      o.orderNumber,
      formatIstYmdDash(settled),
      o.orderType,
      o.customerName ?? "",
      Number(o.subtotal).toFixed(2),
      Number(o.discountTotal).toFixed(2),
      Number(o.compTotal).toFixed(2),
      taxable.toFixed(2),
      cgst.toFixed(2),
      sgst.toFixed(2),
      tax.toFixed(2),
      Number(o.deliveryFee).toFixed(2),
      Number(o.roundOff).toFixed(2),
      Number(o.grandTotal).toFixed(2),
      modes,
    ]
      .map(escCsv)
      .join(",");
  });

  return [header, ...rows].join("\n");
};
