import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { endSession, isAuthenticated, startSession, verifyPassword } from "@/lib/server/auth";
import { adminMiddleware } from "@/lib/server/middleware";
import { bookings, toBooking, type Booking, type BookingStatus } from "@/lib/server/db";

const loginInput = z.object({
  password: z.string().min(1, "Password is required").max(200),
});

const statusInput = z.object({
  code: z.string().min(1),
  status: z.enum(["active", "completed", "expired"]),
});

export const loginFn = createServerFn({ method: "POST" })
  .validator(loginInput)
  .handler(async ({ data }) => {
    if (!verifyPassword(data.password)) return { ok: false as const };
    startSession();
    return { ok: true as const };
  });

export const logoutFn = createServerFn({ method: "POST" }).handler(async () => {
  endSession();
  return { ok: true as const };
});

export const meFn = createServerFn({ method: "GET" }).handler(async () => ({
  authenticated: isAuthenticated(),
}));

export const listBookingsFn = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(async (): Promise<Booking[]> => {
    const docs = await (await bookings()).find({}).sort({ bookedAt: -1 }).limit(500).toArray();
    return docs.map(toBooking);
  });

export const updateBookingStatusFn = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(statusInput)
  .handler(async ({ data }) => {
    const result = await (
      await bookings()
    ).updateOne({ code: data.code }, { $set: { status: data.status as BookingStatus } });
    return { updated: result.matchedCount > 0 };
  });
