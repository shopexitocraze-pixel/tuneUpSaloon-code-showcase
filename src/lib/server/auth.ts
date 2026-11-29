import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import {
  deleteCookie,
  getCookie,
  getRequestProtocol,
  setCookie,
} from "@tanstack/react-start/server";
import { requireEnv } from "./env";

const COOKIE_NAME = "tuneup_admin";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

function sign(payload: string): string {
  return createHmac("sha256", requireEnv("SESSION_SECRET")).update(payload).digest("base64url");
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/** Constant-time password comparison so response time doesn't leak the password. */
export function verifyPassword(input: string): boolean {
  return timingSafeEqual(digest(input), digest(requireEnv("ADMIN_PASSWORD")));
}

export function startSession(): void {
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  const payload = `v1.${expiresAt}`;
  setCookie(COOKIE_NAME, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: getRequestProtocol() === "https",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function endSession(): void {
  deleteCookie(COOKIE_NAME, {
    path: "/",
    secure: getRequestProtocol() === "https",
    sameSite: "lax",
    httpOnly: true,
  });
}

export function isAuthenticated(): boolean {
  const cookie = getCookie(COOKIE_NAME);
  if (!cookie) return false;

  const parts = cookie.split(".");
  if (parts.length !== 3) return false;
  const [version, expiresAt, signature] = parts;
  if (version !== "v1" || !expiresAt || !signature) return false;

  const payload = `${version}.${expiresAt}`;
  const expected = Buffer.from(sign(payload), "utf8");
  const provided = Buffer.from(signature, "utf8");
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return false;

  const expiry = Number(expiresAt);
  return Number.isFinite(expiry) && expiry > Date.now();
}
