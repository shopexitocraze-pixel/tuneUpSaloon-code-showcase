import { createMiddleware } from "@tanstack/react-start";
import { getSession, isAuthenticated } from "./auth";

/**
 * Guards every admin server function. Route guards (`beforeLoad`) only shape UX —
 * this is the actual data/API boundary: without it the handlers are reachable
 * directly by anyone who knows the endpoint.
 */
export const adminMiddleware = createMiddleware({ type: "function" }).server(async ({ next }) => {
  if (!isAuthenticated()) {
    throw new Error("Not authenticated");
  }
  return next();
});

/**
 * Same as `adminMiddleware` but also requires the `admin` role — used for
 * user management so staff accounts can't create or modify logins.
 */
export const requireAdminMiddleware = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const session = getSession();
    if (!session) {
      throw new Error("Not authenticated");
    }
    if (session.role !== "admin") {
      throw new Error("Admin role required");
    }
    return next();
  },
);
