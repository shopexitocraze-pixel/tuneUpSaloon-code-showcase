import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";

/** Secrets read through src/lib/server/env.ts. Keep in sync with the README env table. */
const SERVER_ENV_KEYS = ["ADMIN_PASSWORD", "SESSION_SECRET", "MONGODB_URI", "MONGODB_DB"];

/**
 * Loads .env into process.env so server functions can read secrets (ADMIN_PASSWORD,
 * MONGODB_URI, ...) during local dev. On Vercel the platform already injects them,
 * so anything missing from the files is left untouched.
 */
function envToProcessEnv(): Plugin {
  return {
    name: "app:load-dotenv",
    config(_config, { mode }) {
      // loadEnv(..., "") copies process.env back over the parsed file values (an empty
      // prefix matches every key), so a value written by an earlier run would shadow an
      // edit to `.env` forever. Drop our keys first so the file always wins, then keep
      // the old value only for keys the files don't mention (shell/OS provided).
      const carried: Record<string, string | undefined> = {};
      for (const key of SERVER_ENV_KEYS) {
        carried[key] = process.env[key];
        delete process.env[key];
      }
      const env = loadEnv(mode, process.cwd(), "");
      for (const key of SERVER_ENV_KEYS) {
        if (key in env) process.env[key] = env[key];
        else if (carried[key] !== undefined) process.env[key] = carried[key];
      }
    },
  };
}

export default defineConfig({
  plugins: [
    envToProcessEnv(),
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // Server-fn handlers and middleware are stripped from the client build by the
      // server-fn transform; `server-only` imports are still hard-errors. A blanket
      // `files: ["**/server/**"]` ban would break `createServerFn().middleware(...)`,
      // which must be referenced at module scope.
      importProtection: {
        behavior: "error",
        client: {
          specifiers: ["server-only"],
        },
      },
    }),
    nitro(),
    viteReact(),
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
    ],
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
    ],
  },
});
