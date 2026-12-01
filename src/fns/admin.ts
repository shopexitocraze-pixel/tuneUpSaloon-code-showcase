import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  getSession,
  startSession,
  endSession,
  verifyEnvPassword,
  verifyPasswordHash,
} from "@/lib/server/auth";
import { adminMiddleware } from "@/lib/server/middleware";
import { bookings, toBooking, users, type Booking, type BookingStatus } from "@/lib/server/db";

const loginInput = z.object({
  username: z.string().min(1, "Username is required").max(64),
  password: z.string().min(1, "Password is required").max(200),
});

const statusInput = z.object({
  code: z.string().min(1),
  status: z.enum(["active", "completed", "expired"]),
});

export const loginFn = createServerFn({ method: "POST" })
  .validator(loginInput)
  .handler(async ({ data }) => {
    const username = data.username.trim().toLowerCase();

    // 1. Database users (the normal path).
    const doc = await (await users()).findOne({ username });
    if (doc && doc.active && verifyPasswordHash(data.password, doc.passwordHash)) {
      startSession({ username: doc.username, role: doc.role });
      return { ok: true as const };
    }

    // 2. Fallback super-admin: username "admin" + env ADMIN_PASSWORD. Stays valid
    //    even if the users collection is empty or broken, so you can't lock out.
    if (username === "admin" && verifyEnvPassword(data.password)) {
      startSession({ username: "admin", role: "admin" });
      return { ok: true as const };
    }

    return { ok: false as const };
  });

export const logoutFn = createServerFn({ method: "POST" }).handler(async () => {
  endSession();
  return { ok: true as const };
});

export const meFn = createServerFn({ method: "GET" }).handler(async () => {
  const session = getSession();
  return {
    authenticated: session !== null,
    user: session ? { username: session.username, role: session.role } : null,
  };
});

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
