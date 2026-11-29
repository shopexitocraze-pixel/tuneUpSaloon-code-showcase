import { createMiddleware } from "@tanstack/react-start";
import { isAuthenticated } from "./auth";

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
