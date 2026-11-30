# Tune Up Saloon

Single-page marketing + digital queue site for TUNE UP SALOON (barbershop), built with
[TanStack Start](https://tanstack.com/start) (React 19, Vite, Tailwind CSS v4).

**Features**

- Landing page: hero, about, pricing/services, gallery, CTA
- Style catalog and full-gallery lightbox modals
- Digital queue booking — visitors book a slot, get a ticket ID, and see live queue position
- `/admin` dashboard (password protected): manage bookings and gallery images
- Data stored in MongoDB Atlas, so bookings work for every visitor after deploy

## Requirements

- Node.js 22+ (24 recommended)
- npm (this repo uses `package-lock.json`; do not add `bun.lock`/`yarn.lock`)

## Setup

```sh
npm install
# create a local `.env` (see the table below) — it is gitignored
npm run dev
```

## Environment variables

`.env` and `.env.example` are gitignored and never committed — create `.env` locally
with the four keys below. On Vercel the same keys are set as project environment variables
(they must **not** be prefixed with `VITE_` — that prefix exposes them to the browser).

| Key              | Purpose                                               |
| ---------------- | ----------------------------------------------------- |
| `ADMIN_PASSWORD` | Password for the `/admin` dashboard login             |
| `SESSION_SECRET` | 32+ random chars; signs the admin session cookie      |
| `MONGODB_URI`    | MongoDB Atlas connection string (`mongodb+srv://...`) |
| `MONGODB_DB`     | Database name (defaults to `tuneup_saloon`)           |

Generate a strong secret with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## Scripts

```sh
npm run dev         # dev server
npm run build       # production build (Nitro; targets Vercel when run there)
npm run preview     # preview the production build
npm run lint        # eslint
npm run typecheck   # tsc --noEmit
npm run format      # prettier
```

## Database

Collections created automatically on first use:

- `bookings` — `{ code, name, phone, arrivalTime, bookedAt, status }`
- `gallery` — `{ url, alt, addedAt }`

Indexes: unique `code` on `bookings`, index on `bookings.status`. If the gallery
collection is empty the site falls back to the built-in default images, so no seed
step is required.

## Deploy (Vercel)

1. Push this repo to GitHub and import it at vercel.com/new — Vercel detects TanStack
   Start + Nitro automatically (`vercel.json` pins the framework as a fallback).
2. Add the four environment variables above for Production and Development.
3. Deploy. Every push to `main` creates a production deployment.

## Project layout

```
src/
  routes/           # file-based routes (index.tsx, admin.tsx, __root.tsx)
  components/site/  # page sections and modals
  components/ui/    # shadcn/ui primitives
  lib/              # client utilities, query hooks
  lib/server/        # server-only code: env, db, auth (never imported by the client)
  fns/               # createServerFn definitions (safe for the client to import)
  styles.css        # design tokens (Tailwind v4 @theme) + typography utilities
```
