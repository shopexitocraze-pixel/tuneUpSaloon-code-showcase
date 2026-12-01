import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createBillFn, deleteBillFn } from "@/fns/billing";
import { queryKeys, useBills, useMenu } from "@/lib/queries";
import { billsToCsv, downloadCsv } from "@/lib/billingCsv";
import { Icon } from "@/components/site/Icon";
import { DEFAULT_MENU } from "@/lib/server/menuDefaults";
import type { Bill } from "@/lib/server/db";

const pad = (value: number) => String(value).padStart(2, "0");
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const thisMonth = () => today().slice(0, 7);
const round2 = (value: number) => Math.round(value * 100) / 100;
const rupees = (value: number) =>
  `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

/** Accepts a raw number or something pasted like "₹250+". */
function toAmount(raw: string): number {
  const parsed = Number(raw.replace(/[^\d.]/g, ""));
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

interface DraftItem {
  key: number;
  service: string;
  qty: string;
  price: string;
}

/** Mirrors the `createBillInput` schema in src/fns/billing.ts. */
interface BillInput {
  date: string;
  customer: string;
  items: { service: string; qty: number; price: number }[];
  taxPercent: number;
  note: string;
}

let itemKey = 1;
const blankItem = (): DraftItem => ({ key: itemKey++, service: "", qty: "1", price: "" });

const inputClass = "admin-input";

export function BillingSection() {
  const queryClient = useQueryClient();
  const { data: bills = [] } = useBills(true);
  const { data: menu = DEFAULT_MENU } = useMenu();

  const [date, setDate] = useState(today);
  const [customer, setCustomer] = useState("");
  const [taxPercent, setTaxPercent] = useState("0");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<DraftItem[]>(() => [blankItem()]);
  const [formError, setFormError] = useState("");

  const [period, setPeriod] = useState<string>(thisMonth);

  const months = useMemo(() => {
    const found = new Set<string>(bills.map((bill) => bill.date.slice(0, 7)));
    found.add(thisMonth());
    return Array.from(found).sort().reverse();
  }, [bills]);

  const filtered = useMemo(
    () => bills.filter((bill) => period === "" || bill.date.startsWith(period)),
    [bills, period],
  );
  const revenue = round2(filtered.reduce((sum, bill) => sum + bill.total, 0));
  const taxCollected = round2(filtered.reduce((sum, bill) => sum + bill.taxAmount, 0));

  const taxRate = Math.min(100, Math.max(0, Number(taxPercent) || 0));
  const subtotal = round2(
    items.reduce((sum, item) => sum + (Number(item.qty) || 0) * (toAmount(item.price) || 0), 0),
  );
  const taxAmount = round2((subtotal * taxRate) / 100);
  const grandTotal = round2(subtotal + taxAmount);

  const createBill = useMutation({
    mutationFn: (input: BillInput) => createBillFn({ data: input }),
    onSuccess: () => {
      setFormError("");
      setCustomer("");
      setNote("");
      setTaxPercent("0");
      setItems([blankItem()]);
      void queryClient.invalidateQueries({ queryKey: queryKeys.bills });
    },
    onError: (error) =>
      setFormError(
        error instanceof Error ? error.message.slice(0, 200) : "Could not save the bill.",
      ),
  });

  const removeBill = useMutation({
    mutationFn: (id: string) => deleteBillFn({ data: { id } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.bills }),
  });

  const updateItem = (key: number, patch: Partial<DraftItem>) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  const pickService = (key: number, service: string) => {
    const match = menu.services.find(
      (entry) => entry.name.toLowerCase() === service.trim().toLowerCase(),
    );
    setItems((current) =>
      current.map((item) =>
        item.key === key
          ? { ...item, service, price: match ? toAmount(match.price).toString() : item.price }
          : item,
      ),
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = items.map((item) => ({
      service: item.service.trim(),
      qty: Number(item.qty),
      price: toAmount(item.price),
    }));
    if (parsed.some((line) => !line.service))
      return setFormError("Every line needs a service name.");
    if (parsed.some((line) => !Number.isInteger(line.qty) || line.qty < 1))
      return setFormError("Quantity must be a whole number of at least 1.");
    if (parsed.some((line) => !Number.isFinite(line.price) || line.price < 0))
      return setFormError("Each line needs a valid price.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setFormError("Pick a valid bill date.");
    setFormError("");
    createBill.mutate({
      date,
      customer: customer.trim(),
      items: parsed,
      taxPercent: taxRate,
      note: note.trim(),
    });
  };

  const exportCsv = () => {
    const filename = `tuneup-bills-${period || "all"}.csv`;
    downloadCsv(filename, billsToCsv(filtered));
  };

  const periodLabel = period
    ? new Date(`${period}-01T00:00:00`).toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      })
    : "All time";

  return (
    <div>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="admin-stat">
          <span className="admin-stat-label">Revenue · {periodLabel}</span>
          <span className="admin-stat-value text-primary">{rupees(revenue)}</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-label">Bills</span>
          <span className="admin-stat-value">{filtered.length}</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-label">Tax collected</span>
          <span className="admin-stat-value">{rupees(taxCollected)}</span>
        </div>
      </div>

      <div className="mb-8 flex flex-wrap items-end gap-4">
        <label className="block">
          <span className="admin-label">Period</span>
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            className="admin-input !w-auto"
          >
            <option value="">All months</option>
            {months.map((month) => (
              <option key={month} value={month}>
                {new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                })}
              </option>
            ))}
          </select>
        </label>
        <button onClick={exportCsv} disabled={filtered.length === 0} className="admin-btn">
          <Icon name="download" className="text-[18px]" />
          Download CSV
        </button>
      </div>

      <form onSubmit={submit} className="admin-card mb-10">
        <h3 className="admin-h2 mb-4">New Bill</h3>

        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="admin-label">Bill date</span>
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="admin-label">Customer (optional)</span>
            <input
              type="text"
              value={customer}
              maxLength={80}
              placeholder="Walk-in"
              onChange={(event) => setCustomer(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="admin-label">Tax %</span>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={taxPercent}
              onChange={(event) => setTaxPercent(event.target.value)}
              className={inputClass}
            />
          </label>
        </div>

        <datalist id="service-options">
          {menu.services.map((service) => (
            <option key={service.name} value={service.name} />
          ))}
        </datalist>

        <div className="mb-2 grid grid-cols-[1fr_72px_112px_36px] gap-2 sm:grid-cols-[1fr_72px_112px_36px]">
          <span className="admin-label !mb-0">Service</span>
          <span className="admin-label !mb-0">Qty</span>
          <span className="admin-label !mb-0">Price</span>
          <span />
        </div>

        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.key} className="grid grid-cols-[1fr_72px_112px_36px] gap-2">
              <input
                list="service-options"
                value={item.service}
                maxLength={80}
                placeholder="Hair Cut"
                aria-label="Service name"
                onChange={(event) => pickService(item.key, event.target.value)}
                className={inputClass}
              />
              <input
                type="number"
                min={1}
                step={1}
                value={item.qty}
                aria-label="Quantity"
                onChange={(event) => updateItem(item.key, { qty: event.target.value })}
                className={inputClass}
              />
              <input
                type="number"
                min={0}
                step="0.01"
                value={item.price}
                aria-label="Unit price"
                onChange={(event) => updateItem(item.key, { price: event.target.value })}
                className={inputClass}
              />
              <button
                type="button"
                aria-label="Remove line"
                disabled={items.length === 1}
                onClick={() => setItems((current) => current.filter((row) => row.key !== item.key))}
                className="admin-btn flex h-[38px] w-9 items-center justify-center !px-0 text-on-surface-variant disabled:opacity-30"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setItems((current) => [...current, blankItem()])}
          className="admin-btn mt-3 !border-0 !bg-transparent !px-0 !text-primary"
        >
          <Icon name="add" className="text-[18px]" /> Add line
        </button>

        <label className="mt-4 block">
          <span className="admin-label">Note (optional)</span>
          <input
            type="text"
            value={note}
            maxLength={200}
            placeholder="Cash / UPI / card reference"
            onChange={(event) => setNote(event.target.value)}
            className={inputClass}
          />
        </label>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-outline-variant pt-4">
          <div className="space-y-1 text-sm text-on-surface-variant">
            <p>Subtotal: {rupees(subtotal)}</p>
            <p>
              Tax ({taxRate}%): {rupees(taxAmount)}
            </p>
            <p className="text-base font-semibold text-on-surface">Total: {rupees(grandTotal)}</p>
          </div>
          <div className="flex items-center gap-4">
            {formError ? (
              <p role="alert" className="max-w-xs text-sm text-red-600">
                {formError}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={createBill.isPending}
              className="admin-btn admin-btn-primary"
            >
              {createBill.isPending ? "Saving…" : "Create Bill"}
            </button>
          </div>
        </div>
      </form>

      <div className="admin-card overflow-x-auto !p-0">
        <table className="admin-table">
          <thead>
            <tr>
              <th className="admin-th">Bill #</th>
              <th className="admin-th">Date</th>
              <th className="admin-th">Customer</th>
              <th className="admin-th">Items</th>
              <th className="admin-th">Subtotal</th>
              <th className="admin-th">Tax</th>
              <th className="admin-th">Total</th>
              <th className="admin-th" />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="admin-td admin-muted italic">
                  No bills for {periodLabel.toLowerCase()}.
                </td>
              </tr>
            ) : (
              filtered.map((bill: Bill) => (
                <tr key={bill.id}>
                  <td className="admin-td font-mono text-xs text-primary">{bill.billNo}</td>
                  <td className="admin-td">{bill.date}</td>
                  <td className="admin-td">{bill.customer || "—"}</td>
                  <td className="admin-td text-sm text-on-surface-variant">
                    {bill.items.map((item) => `${item.service} ×${item.qty}`).join(", ")}
                    {bill.note ? <span className="block opacity-70">{bill.note}</span> : null}
                  </td>
                  <td className="admin-td">{rupees(bill.subtotal)}</td>
                  <td className="admin-td text-sm">
                    {rupees(bill.taxAmount)}
                    <span className="text-on-surface-variant"> ({bill.taxPercent}%)</span>
                  </td>
                  <td className="admin-td font-semibold text-primary">{rupees(bill.total)}</td>
                  <td className="admin-td">
                    <button
                      aria-label={`Delete ${bill.billNo}`}
                      onClick={() => {
                        if (window.confirm(`Delete bill ${bill.billNo}? This cannot be undone.`)) {
                          removeBill.mutate(bill.id);
                        }
                      }}
                      className="text-on-surface-variant transition-colors hover:text-red-600"
                    >
                      <Icon name="delete" className="text-[20px]" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
