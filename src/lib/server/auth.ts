import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import {
  deleteCookie,
  getCookie,
  getRequestProtocol,
  setCookie,
} from "@tanstack/react-start/server";
import { requireEnv } from "./env";
import type { UserRole } from "./db";

const COOKIE_NAME = "tuneup_admin";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

/** Who is logged in — carried in the signed cookie so guards don't need a DB read. */
export interface Session {
  username: string;
  role: UserRole;
}

function hmac(payload: string): string {
  return createHmac("sha256", requireEnv("SESSION_SECRET")).update(payload).digest("base64url");
}

function envDigest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/** Fallback super-admin check against the env `ADMIN_PASSWORD` (constant-time). */
export function verifyEnvPassword(input: string): boolean {
  return timingSafeEqual(envDigest(input), envDigest(requireEnv("ADMIN_PASSWORD")));
}

// ---------------------------------------------------------------------------
// User passwords — scrypt (node:crypto, no extra dependency), per-user salt.
// Stored as `scrypt$N$r$p$salt$hash` so parameters can be raised later without
// invalidating old hashes.
// ---------------------------------------------------------------------------

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 32;
const SCRYPT_SALT_BYTES = 16;

export function hashPassword(password: string): string {
  const salt = randomBytes(SCRYPT_SALT_BYTES);
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return [
    "scrypt",
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString("base64url"),
    hash.toString("base64url"),
  ].join("$");
}

/** Constant-time verification of a stored `scrypt$…` hash. */
export function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, nRaw, rRaw, pRaw, saltRaw, hashRaw] = parts;
  const N = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return false;

  let expected: Buffer;
  let salt: Buffer;
  try {
    salt = Buffer.from(saltRaw ?? "", "base64url");
    expected = Buffer.from(hashRaw ?? "", "base64url");
  } catch {
    return false;
  }
  if (salt.length === 0 || expected.length === 0) return false;

  const actual = scryptSync(password, salt, expected.length, { N, r, p });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// ---------------------------------------------------------------------------
// Signed session cookie — `v2.<exp>.<b64url payload>.<hmac>`.
// v1 (no identity) cookies are simply rejected; users log in once after deploy.
// ---------------------------------------------------------------------------

function encodePayload(session: Session): string {
  return Buffer.from(JSON.stringify({ u: session.username, r: session.role })).toString(
    "base64url",
  );
}

function decodePayload(encoded: string): Session | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (typeof parsed !== "object" || parsed === null) return null;
    const { u, r } = parsed as { u?: unknown; r?: unknown };
    if (typeof u !== "string" || u.length === 0 || u.length > 64) return null;
    if (r !== "admin" && r !== "staff") return null;
    return { username: u, role: r };
  } catch {
    return null;
  }
}

export function startSession(session: Session): void {
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  const payload = `v2.${expiresAt}.${encodePayload(session)}`;
  setCookie(COOKIE_NAME, `${payload}.${hmac(payload)}`, {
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

/** Validates signature + expiry and returns the session, or null. */
export function getSession(): Session | null {
  const cookie = getCookie(COOKIE_NAME);
  if (!cookie) return null;

  const parts = cookie.split(".");
  if (parts.length !== 4) return null;
  const [version, expiresAt, payload, signature] = parts;
  if (version !== "v2" || !expiresAt || !payload || !signature) return null;

  const signed = `${version}.${expiresAt}.${payload}`;
  const expected = Buffer.from(hmac(signed), "utf8");
  const provided = Buffer.from(signature, "utf8");
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;

  const expiry = Number(expiresAt);
  if (!Number.isFinite(expiry) || expiry <= Date.now()) return null;

  return decodePayload(payload);
}

export function isAuthenticated(): boolean {
  return getSession() !== null;
}
