import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { bookings, generateCode, toBooking, type Booking } from "@/lib/server/db";

export const BOOKING_TTL_MS = 3 * 60 * 60 * 1000;
/** Rough serving time per customer ahead in the queue (mock scheduling). */
export const SLOT_MS = 30 * 60 * 1000;

export type MyBooking = Booking & {
  /** How many active customers were queued before this one. */
  queueAhead: number;
};

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const createBookingInput = z.object({
  visitorId: z.string().min(8).max(64),
  name: z.string().trim().min(2).max(60),
  phone: z.string().regex(/^\d{10}$/, "Enter exactly 10 digits"),
  arrivalTime: z.string().regex(timePattern, "Enter a valid arrival time"),
});

async function findActiveBooking(visitorId: string) {
  const collection = await bookings();
  const doc = await collection.findOne({ visitorId, status: "active" }, { sort: { bookedAt: -1 } });
  if (!doc) return null;

  if (Date.now() - doc.bookedAt > BOOKING_TTL_MS) {
    await collection.updateOne({ code: doc.code }, { $set: { status: "expired" } });
    return null;
  }

  const queueAhead = await collection.countDocuments({
    status: "active",
    bookedAt: { $lt: doc.bookedAt },
  });

  return { ...toBooking(doc), queueAhead };
}

async function insertBooking(input: z.infer<typeof createBookingInput>): Promise<MyBooking | null> {
  const collection = await bookings();

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateCode(attempt);
    try {
      const bookedAt = Date.now();
      await collection.insertOne({
        code,
        visitorId: input.visitorId,
        name: input.name,
        phone: input.phone,
        arrivalTime: input.arrivalTime,
        bookedAt,
        status: "active",
      });
      return {
        code,
        name: input.name,
        phone: input.phone,
        arrivalTime: input.arrivalTime,
        bookedAt,
        status: "active",
        queueAhead: 0,
      };
    } catch (error) {
      const isDuplicateCode =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: number }).code === 11000;
      if (!isDuplicateCode) throw error;
    }
  }

  return null;
}

export const createBookingFn = createServerFn({ method: "POST" })
  .validator(createBookingInput)
  .handler(async ({ data }) => {
    const existing = await findActiveBooking(data.visitorId);
    if (existing) return existing;
    return insertBooking(data);
  });

export const getMyBookingFn = createServerFn({ method: "POST" })
  .validator(createBookingInput.pick({ visitorId: true }))
  .handler(async ({ data }) => findActiveBooking(data.visitorId));
