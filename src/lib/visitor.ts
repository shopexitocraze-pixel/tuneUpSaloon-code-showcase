const STORAGE_KEY = "tuneup_visitor_id";

/** Returns the id stored for this browser, if any (never created during SSR). */
export function readVisitorId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Creates and persists a per-device id so a visitor can find their own booking. */
export function createVisitorId(): string {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Private browsing / storage disabled — the id still works for this render.
  }
  return id;
}
