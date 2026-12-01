import { MongoClient, ObjectId, type Collection, type Db } from "mongodb";
import { mongoDbName, requireEnv } from "./env";

export type BookingStatus = "active" | "completed" | "expired";

export interface BookingDoc {
  _id?: ObjectId;
  /** Short human-readable ticket shown to the customer, e.g. `TUP-4KX2`. */
  code: string;
  /** Browser id so a visitor can see their own booking on any page. */
  visitorId: string;
  name: string;
  phone: string;
  arrivalTime: string;
  bookedAt: number;
  status: BookingStatus;
}

/** Public, JSON-safe projection of a booking (never leaks `_id` or `visitorId`). */
export interface Booking {
  code: string;
  name: string;
  phone: string;
  arrivalTime: string;
  bookedAt: number;
  status: BookingStatus;
}

export interface GalleryDoc {
  _id?: ObjectId;
  url: string;
  alt: string;
  addedAt: number;
}

export interface GalleryImage {
  id: string;
  url: string;
  alt: string;
  addedAt: number;
}

export interface ServiceItem {
  name: string;
  price: string;
}

export interface ComboOffer {
  title: string;
  price: string;
}

/** Public shape of the pricing menu rendered on the home page. */
export interface Menu {
  services: ServiceItem[];
  combo: ComboOffer;
}

export interface MenuDoc extends Menu {
  _id?: ObjectId;
  /** Single-document collection; always keyed `"main"`. */
  key: "main";
  updatedAt: number;
}

/** One line of a bill — price is the unit price in rupees. */
export interface BillLine {
  service: string;
  qty: number;
  price: number;
}

/** Public, JSON-safe bill (never leaks `_id`). */
export interface Bill {
  id: string;
  billNo: string;
  /** Billing date as `YYYY-MM-DD` (what the shop writes on the invoice). */
  date: string;
  customer: string;
  items: BillLine[];
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  total: number;
  note: string;
  createdAt: number;
}

export interface BillDoc {
  _id?: ObjectId;
  billNo: string;
  date: string;
  customer: string;
  items: BillLine[];
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  total: number;
  note: string;
  createdAt: number;
}

export type UserRole = "admin" | "staff";

export interface UserDoc {
  _id?: ObjectId;
  /** Lowercase login name, unique across the collection. */
  username: string;
  /** `scrypt$N$r$p$salt$hash` — never sent to the client. */
  passwordHash: string;
  role: UserRole;
  /** Deactivated users cannot log in; existing sessions die on next sensitive call. */
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Public, JSON-safe user (never leaks `passwordHash`). */
export interface AdminUser {
  username: string;
  role: UserRole;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

type GlobalWithMongo = typeof globalThis & {
  __mongoClient?: Promise<MongoClient>;
  __mongoIndexes?: Promise<void>;
};

const globalScope = globalThis as GlobalWithMongo;

async function getDb(): Promise<Db> {
  const uri = requireEnv("MONGODB_URI");

  if (!globalScope.__mongoClient) {
    globalScope.__mongoClient = new MongoClient(uri, { maxPoolSize: 5 }).connect();
  }

  const client = await globalScope.__mongoClient;
  const db = client.db(mongoDbName());

  if (!globalScope.__mongoIndexes) {
    globalScope.__mongoIndexes = Promise.all([
      db.collection("bookings").createIndex({ code: 1 }, { unique: true }),
      db.collection("bookings").createIndex({ status: 1, bookedAt: 1 }),
      db.collection("gallery").createIndex({ addedAt: 1 }),
      db.collection("menu").createIndex({ key: 1 }, { unique: true }),
      db.collection("bills").createIndex({ date: 1 }),
      db.collection("bills").createIndex({ createdAt: -1 }),
      db.collection("users").createIndex({ username: 1 }, { unique: true }),
    ]).then(() => undefined);
  }
  await globalScope.__mongoIndexes;

  return db;
}

export async function bookings(): Promise<Collection<BookingDoc>> {
  return (await getDb()).collection<BookingDoc>("bookings");
}

export async function gallery(): Promise<Collection<GalleryDoc>> {
  return (await getDb()).collection<GalleryDoc>("gallery");
}

export async function menu(): Promise<Collection<MenuDoc>> {
  return (await getDb()).collection<MenuDoc>("menu");
}

export async function bills(): Promise<Collection<BillDoc>> {
  return (await getDb()).collection<BillDoc>("bills");
}

export async function users(): Promise<Collection<UserDoc>> {
  return (await getDb()).collection<UserDoc>("users");
}

export function toAdminUser(doc: UserDoc): AdminUser {
  return {
    username: doc.username,
    role: doc.role,
    active: doc.active,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function toBill(doc: BillDoc): Bill {
  return {
    id: doc._id ? doc._id.toHexString() : "",
    billNo: doc.billNo,
    date: doc.date,
    customer: doc.customer,
    items: doc.items,
    subtotal: doc.subtotal,
    taxPercent: doc.taxPercent,
    taxAmount: doc.taxAmount,
    total: doc.total,
    note: doc.note,
    createdAt: doc.createdAt,
  };
}

/**
 * Sequential invoice number (`INV-0001`, `INV-0002`, …) — auditors expect a gapless
 * series, so the counter is an atomic `$inc` rather than a count of documents.
 */
export async function nextBillNumber(): Promise<string> {
  const counters = (await getDb()).collection<{ _id: string; seq: number }>("counters");
  const doc = await counters.findOneAndUpdate(
    { _id: "bill" },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  const seq = doc?.seq ?? 1;
  return `INV-${String(seq).padStart(4, "0")}`;
}

export function toBooking(doc: BookingDoc): Booking {
  return {
    code: doc.code,
    name: doc.name,
    phone: doc.phone,
    arrivalTime: doc.arrivalTime,
    bookedAt: doc.bookedAt,
    status: doc.status,
  };
}

export function toGalleryImage(doc: GalleryDoc): GalleryImage {
  return {
    id: doc._id ? doc._id.toHexString() : "",
    url: doc.url,
    alt: doc.alt,
    addedAt: doc.addedAt,
  };
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Collision-resistant, human-readable ticket id (no 0/O/1/I). */
export function generateCode(attempt = 0): string {
  let suffix = "";
  const bytes = new Uint8Array(4);
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  for (const byte of bytes) {
    suffix += CODE_ALPHABET[byte % CODE_ALPHABET.length] ?? "X";
  }
  return attempt > 0 ? `TUP-${suffix}${attempt}` : `TUP-${suffix}`;
}
