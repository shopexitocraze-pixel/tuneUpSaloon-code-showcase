import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";

/**
 * Loads .env into process.env so server functions can read secrets (ADMIN_PASSWORD,
 * MONGODB_URI, ...) during local dev. On Vercel the platform already injects them,
 * so this never overwrites what the platform provides.
 */
function envToProcessEnv(): Plugin {
  return {
    name: "app:load-dotenv",
    config(_config, { mode }) {
      const env = loadEnv(mode, process.cwd(), "");
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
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
