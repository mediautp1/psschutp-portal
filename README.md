# PSSCHUTP Portal

Members' portal for **Persatuan Seni Silat Cekak Hanafi, Universiti Teknologi PETRONAS**:
class check-in by QR, points, announcements, org chart and club admin.
Mobile-first, Bahasa Melayu by default (English toggle), and it costs RM0 to run.

> **New here?** Follow [Local setup](#local-setup) below. It takes about 30 minutes,
> most of it waiting for downloads. To create the online accounts (Supabase, Vercel,
> Microsoft, Google…), see [docs/SETUP.md](docs/SETUP.md).

## Tech stack

| Part             | What we use                                                          |
| ---------------- | -------------------------------------------------------------------- |
| Web app          | Next.js 16 (App Router) + TypeScript, Tailwind CSS v4 + shadcn/ui    |
| Database & login | Supabase (Postgres, Auth, Storage, Row-Level Security)               |
| Languages        | next-intl: `messages/ms.json` (default) and `messages/en.json`       |
| Hosting          | Vercel (free Hobby plan)                                             |
| Tests            | Vitest (unit), Playwright (end-to-end), SQL scripts (database rules) |

## Local setup

### 1. Install these once

- **Node.js 22 or newer** (24 recommended): <https://nodejs.org>
- **Git**: <https://git-scm.com>
- **Docker Desktop** (runs the local database): <https://www.docker.com/products/docker-desktop/>
  - Windows: install WSL first by running `wsl --install` in PowerShell (as admin), restart, then install Docker Desktop.
  - Open Docker Desktop once and wait until it says **Engine running**.
- A code editor, e.g. **VS Code**.

### 2. Get the code and install packages

```bash
git clone https://github.com/<club-account>/psschutp-portal.git
cd psschutp-portal
npm ci
```

### 3. Start the local database

```bash
npm run db:start
```

The first run downloads the Supabase images (a few minutes). When it finishes it prints
an **API URL** and keys. Run `npx supabase status` to see them again later.

### 4. Create your `.env.local`

```bash
cp .env.example .env.local
```

Open `.env.local` and paste the values printed by `db:start`:

- `NEXT_PUBLIC_SUPABASE_URL` → the API URL (usually `http://127.0.0.1:54321`)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` → the anon / publishable key
- `SUPABASE_SERVICE_ROLE_KEY` → the service_role / secret key

### 5. Run the app

```bash
npm run dev
```

Open <http://localhost:3000>. Supabase Studio (database admin UI) is at <http://127.0.0.1:54323>.

## Everyday commands

| Command             | What it does                                       |
| ------------------- | -------------------------------------------------- |
| `npm run dev`       | Start the app at http://localhost:3000             |
| `npm run db:start`  | Start the local Supabase (needs Docker running)    |
| `npm run db:stop`   | Stop the local Supabase                            |
| `npm run db:reset`  | Wipe the local database, rerun migrations and seed |
| `npm run typecheck` | Check TypeScript types                             |
| `npm run lint`      | Check code for common mistakes                     |
| `npm run format`    | Auto-format all files with Prettier                |
| `npm test`          | Run unit tests (Vitest)                            |
| `npm run test:e2e`  | Run browser tests (Playwright)*                    |
| `npm run build`     | Production build (what Vercel runs)                |

\* First time only: `npx playwright install chromium`.

CI (GitHub Actions) runs typecheck, lint, formatting, unit tests and build on every push.

## Where things live

```
app/            Pages and routes (Next.js App Router)
  (auth)/       Sign-in page
  (app)/        Pages for signed-in members (admin/ is exco-only)
components/     React components (ui/ = shadcn/ui building blocks)
lib/            Supabase clients, i18n, permissions, helpers
messages/       All UI text: ms.json (Malay) and en.json (English)
supabase/       Database: migrations/, seed.sql, tests/ (RLS), config.jsonc
tests/          unit/ (Vitest) and e2e/ (Playwright)
docs/           SETUP.md, DECISIONS.md, HANDOVER.md
```

- **Change the club colours:** edit the top section of [app/globals.css](app/globals.css).
- **Change the logo:** replace [public/logo.svg](public/logo.svg) (keep the file name).
- **Change any text:** edit [messages/ms.json](messages/ms.json) and [messages/en.json](messages/en.json).

## Important rules for contributors

1. **Security lives in the database.** Every permission is enforced by Supabase Row-Level
   Security (RLS). Hiding a button is never enough.
2. **Never commit secrets.** `.env.local` is git-ignored. The service role key is server-only.
3. **Next.js 16 is different from older tutorials** (for example `middleware.ts` is now
   `proxy.ts`). Check `node_modules/next/dist/docs/` when in doubt.
4. Use [Conventional Commits](https://www.conventionalcommits.org): `feat:`, `fix:`, `chore:`, `docs:`…
5. Record why you made non-obvious choices in [docs/DECISIONS.md](docs/DECISIONS.md).

## Documentation

- [docs/SETUP.md](docs/SETUP.md): creating the accounts and production setup, step by step
- [docs/DECISIONS.md](docs/DECISIONS.md): why things are built the way they are
- [docs/HANDOVER.md](docs/HANDOVER.md): for the next Tech Lead (accounts, secrets, yearly tasks)
