import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSession, hashPassword } from "@/lib/server/auth";
import { requireAdminMiddleware } from "@/lib/server/middleware";
import { toAdminUser, users, type AdminUser, type UserRole } from "@/lib/server/db";

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "At least 3 characters")
  .max(32, "At most 32 characters")
  .regex(/^[a-z0-9][a-z0-9._-]*$/, "Lowercase letters, digits, dot, dash or underscore");

const passwordSchema = z.string().min(6, "At least 6 characters").max(200);
const roleSchema = z.enum(["admin", "staff"]);

const usernameOnly = z.object({ username: usernameSchema });

const createUserInput = z.object({
  username: usernameSchema,
  password: passwordSchema,
  role: roleSchema,
});

const roleInput = z.object({ username: usernameSchema, role: roleSchema });
const activeInput = z.object({ username: usernameSchema, active: z.boolean() });
const passwordInput = z.object({ username: usernameSchema, password: passwordSchema });

/**
 * Blocks the last resort: demoting, deactivating or deleting the only remaining
 * active admin. Skipped when the target isn't currently an active admin (e.g.
 * removing a staff account) so those stay possible on a fresh install.
 */
async function assertNotLastActiveAdmin(targetUsername: string): Promise<void> {
  const coll = await users();
  const target = await coll.findOne({ username: targetUsername });
  if (!target || target.role !== "admin" || !target.active) return;
  const others = await coll.countDocuments({
    role: "admin",
    active: true,
    username: { $ne: targetUsername },
  });
  if (others === 0) {
    throw new Error("At least one other active admin must remain");
  }
}

function assertNotSelf(targetUsername: string, action: string): void {
  const session = getSession();
  if (session && session.username === targetUsername) {
    throw new Error(`You cannot ${action} your own account`);
  }
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export const listUsersFn = createServerFn({ method: "GET" })
  .middleware([requireAdminMiddleware])
  .handler(async (): Promise<AdminUser[]> => {
    const docs = await (await users()).find({}).sort({ username: 1 }).limit(200).toArray();
    return docs.map(toAdminUser);
  });

export const createUserFn = createServerFn({ method: "POST" })
  .middleware([requireAdminMiddleware])
  .validator(createUserInput)
  .handler(
    async ({ data }): Promise<{ ok: true; user: AdminUser } | { ok: false; error: string }> => {
      const now = Date.now();
      try {
        const result = await (
          await users()
        ).insertOne({
          username: data.username,
          passwordHash: hashPassword(data.password),
          role: data.role,
          active: true,
          createdAt: now,
          updatedAt: now,
        });
        return {
          ok: true as const,
          user: toAdminUser({
            username: data.username,
            passwordHash: "",
            role: data.role,
            active: true,
            createdAt: now,
            updatedAt: now,
            _id: result.insertedId,
          }),
        };
      } catch (error) {
        if (isDuplicateKey(error)) return { ok: false as const, error: "Username already exists" };
        throw error;
      }
    },
  );

export const updateUserRoleFn = createServerFn({ method: "POST" })
  .middleware([requireAdminMiddleware])
  .validator(roleInput)
  .handler(async ({ data }) => {
    if (data.role !== "admin") {
      assertNotSelf(data.username, "demote");
      await assertNotLastActiveAdmin(data.username);
    }
    const result = await (
      await users()
    ).updateOne({ username: data.username }, { $set: { role: data.role, updatedAt: Date.now() } });
    return { updated: result.matchedCount > 0 };
  });

export const setUserActiveFn = createServerFn({ method: "POST" })
  .middleware([requireAdminMiddleware])
  .validator(activeInput)
  .handler(async ({ data }) => {
    if (!data.active) {
      assertNotSelf(data.username, "deactivate");
      await assertNotLastActiveAdmin(data.username);
    }
    const result = await (
      await users()
    ).updateOne(
      { username: data.username },
      { $set: { active: data.active, updatedAt: Date.now() } },
    );
    return { updated: result.matchedCount > 0 };
  });

export const resetUserPasswordFn = createServerFn({ method: "POST" })
  .middleware([requireAdminMiddleware])
  .validator(passwordInput)
  .handler(async ({ data }) => {
    const result = await (
      await users()
    ).updateOne(
      { username: data.username },
      { $set: { passwordHash: hashPassword(data.password), updatedAt: Date.now() } },
    );
    return { updated: result.matchedCount > 0 };
  });

export const deleteUserFn = createServerFn({ method: "POST" })
  .middleware([requireAdminMiddleware])
  .validator(usernameOnly)
  .handler(async ({ data }) => {
    assertNotSelf(data.username, "delete");
    await assertNotLastActiveAdmin(data.username);
    const result = await (await users()).deleteOne({ username: data.username });
    return { deleted: result.deletedCount > 0 };
  });
