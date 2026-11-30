import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ObjectId } from "mongodb";
import { adminMiddleware } from "@/lib/server/middleware";
import { bills, nextBillNumber, toBill, type Bill, type BillLine } from "@/lib/server/db";

const lineSchema = z.object({
  service: z.string().trim().min(1, "Service is required").max(80),
  qty: z.number().int().min(1, "Qty must be at least 1").max(999),
  price: z.number().min(0).max(10_000_000),
});

const createBillInput = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  customer: z.string().trim().max(80).default(""),
  items: z.array(lineSchema).min(1, "Add at least one item").max(50),
  taxPercent: z.number().min(0).max(100).default(0),
  note: z.string().trim().max(200).default(""),
});

const removeBillInput = z.object({ id: z.string().min(1) });

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Money maths lives on the server so a tampered client can't understate a bill. */
function totalsFor(items: BillLine[], taxPercent: number) {
  const subtotal = round2(items.reduce((sum, item) => sum + item.qty * item.price, 0));
  const taxAmount = round2((subtotal * taxPercent) / 100);
  return { subtotal, taxAmount, total: round2(subtotal + taxAmount) };
}

export const createBillFn = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(createBillInput)
  .handler(async ({ data }): Promise<Bill> => {
    const { subtotal, taxAmount, total } = totalsFor(data.items, data.taxPercent);
    const billNo = await nextBillNumber();
    const createdAt = Date.now();
    const result = await (
      await bills()
    ).insertOne({
      billNo,
      date: data.date,
      customer: data.customer,
      items: data.items,
      subtotal,
      taxPercent: data.taxPercent,
      taxAmount,
      total,
      note: data.note,
      createdAt,
    });
    return {
      id: result.insertedId.toHexString(),
      billNo,
      date: data.date,
      customer: data.customer,
      items: data.items,
      subtotal,
      taxPercent: data.taxPercent,
      taxAmount,
      total,
      note: data.note,
      createdAt,
    };
  });

export const listBillsFn = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(async (): Promise<Bill[]> => {
    const docs = await (await bills()).find({}).sort({ createdAt: -1 }).limit(2000).toArray();
    return docs.map(toBill);
  });

export const deleteBillFn = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(removeBillInput)
  .handler(async ({ data }) => {
    if (!ObjectId.isValid(data.id)) return { removed: false };
    const result = await (await bills()).deleteOne({ _id: new ObjectId(data.id) });
    return { removed: result.deletedCount > 0 };
  });
