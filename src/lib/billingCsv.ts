import type { Bill } from "@/lib/server/db";

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** CSV cell escaping (RFC 4180): quote fields containing comma, quote or newline. */
function cell(value: string | number): string {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const HEADER = [
  "bill_no",
  "date",
  "customer",
  "service",
  "qty",
  "unit_price",
  "line_total",
  "subtotal",
  "tax_percent",
  "tax_amount",
  "bill_total",
  "note",
];

/**
 * One row per line item (bill-level totals repeated) — the layout accounting
 * software and a GST/audit reviewer both expect.
 */
export function billsToCsv(bills: Bill[]): string {
  const rows: string[] = [HEADER.join(",")];
  for (const bill of bills) {
    for (const item of bill.items) {
      rows.push(
        [
          bill.billNo,
          bill.date,
          bill.customer,
          item.service,
          item.qty,
          item.price,
          round2(item.qty * item.price),
          bill.subtotal,
          bill.taxPercent,
          bill.taxAmount,
          bill.total,
          bill.note,
        ]
          .map(cell)
          .join(","),
      );
    }
  }
  return rows.join("\r\n");
}

/** Browser-only download; the UTF-8 BOM keeps ₹ readable when opened in Excel. */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
