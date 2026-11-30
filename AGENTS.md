# Working in this repo

## Commands

```sh
npm run dev         # dev server
npm run lint        # eslint — run before you finish
npm run typecheck   # tsc --noEmit — run before you finish
npm run build       # production build — run before you finish
npm run format      # prettier
```

## Conventions

- Package manager is **npm**. Do not add `bun.lock`, `yarn.lock`, or `pnpm-lock.yaml`.
- Server-only code lives in `src/lib/server/` (env, db, auth). It must only be reached
  from inside `createServerFn(...)` handlers/middleware, which the build strips from the
  client bundle — never import it from a component. Shared entry points for the client
  are the `createServerFn` definitions in `src/fns/`.
- Secrets are read from `process.env` (never `import.meta.env`), and never use the
  `VITE_` prefix for them — Vite inlines `VITE_*` into the browser bundle.
- Never commit `.env` or `.env.example` — both are gitignored and out of history. When you
  add a key, document it in the README environment table instead.
- Do not rewrite published git history (no force push / rebase of pushed commits).
- Tailwind v4: design tokens and typography utilities live in `src/styles.css`. If a
  class like `body-sm` or `display-sm` is used in JSX it must be defined there too.

## Before you finish

Run `npm run lint && npm run typecheck && npm run build` and make sure all three pass.
