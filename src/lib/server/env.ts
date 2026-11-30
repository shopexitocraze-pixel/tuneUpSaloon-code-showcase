/**
 * Server-only environment access.
 *
 * Secrets are read from `process.env` so they are never inlined into the browser
 * bundle (Vite only inlines `VITE_*` prefixed vars, which we deliberately don't use).
 * Locally the values come from `.env` (loaded by vite.config.ts); on Vercel they come
 * from the project's environment variables.
 */
export function env(name: string): string | undefined {
  const raw = process.env[name];
  if (raw === undefined) return undefined;
  const value = raw.trim();
  return value.length > 0 ? value : undefined;
}

export function requireEnv(name: string): string {
  const value = env(name);
  if (value === undefined) {
    const where =
      process.env["VERCEL"] === "1"
        ? "add it in Vercel → Project Settings → Environment Variables"
        : "create `.env` with the four keys listed in the README";
    throw new Error(`Missing environment variable "${name}" — ${where}.`);
  }
  return value;
}

export function mongoDbName(): string {
  return env("MONGODB_DB") ?? "tuneup_saloon";
}
