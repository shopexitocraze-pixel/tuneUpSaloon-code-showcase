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
