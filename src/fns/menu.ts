import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adminMiddleware } from "@/lib/server/middleware";
import { menu as menuCollection, type Menu } from "@/lib/server/db";
import { DEFAULT_MENU } from "@/lib/server/menuDefaults";

const serviceInput = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  price: z.string().trim().min(1, "Price is required").max(24),
});

const saveMenuInput = z.object({
  services: z.array(serviceInput).min(1, "At least one service is required").max(20),
  combo: z.object({
    title: z.string().trim().min(1, "Combo title is required").max(80),
    price: z.string().trim().min(1, "Combo price is required").max(24),
  }),
});

export const getMenuFn = createServerFn({ method: "GET" }).handler(async (): Promise<Menu> => {
  try {
    const doc = await (await menuCollection()).findOne({ key: "main" });
    if (!doc) return DEFAULT_MENU;
    return { services: doc.services, combo: doc.combo };
  } catch (error) {
    // Public read: a missing secret or unreachable Atlas must never break the
    // homepage — render the defaults instead and let /admin show the real error.
    console.error("[menu] serving defaults, database unavailable:", error);
    return DEFAULT_MENU;
  }
});

export const saveMenuFn = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(saveMenuInput)
  .handler(async ({ data }): Promise<Menu> => {
    const collection = await menuCollection();
    await collection.updateOne(
      { key: "main" },
      { $set: { services: data.services, combo: data.combo, updatedAt: Date.now() } },
      { upsert: true },
    );
    return { services: data.services, combo: data.combo };
  });
