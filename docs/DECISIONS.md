# Decisions

Short records of choices that aren't obvious from the code. Newest at the bottom.
Format: what we decided, and why.

## D-001 npm as the package manager (2026-12-02)

npm comes with Node.js, so a new student has one less tool to install.

## D-002 shadcn/ui on Radix, "Nova" preset (2026-12-02)

shadcn/ui now offers several bases (Radix, Base UI, React Aria). We use **Radix** because
it has the most examples and answers online. Components are copied into
`components/ui/` and can be edited freely.

Changes we made to the copied components:

- `button.tsx`: default height 44 px (`h-11`) and icon buttons 44 × 44 px, because the spec requires
  tap targets of at least 44 px. Primary hover uses `--primary-hover`.
- `card.tsx`: a 1 px border instead of a ring, and 20 px padding.
- Both import `cn` from `@/lib/utils` so there is one place to change it.

## D-003 Next.js Cache Components turned off (2026-12-02)

`create-next-app` 16.4 enables `cacheComponents` by default. With it on, any page that
reads cookies (which is every signed-in page here) has to be wrapped in `<Suspense>`
boundaries, and the caching rules are harder for a new student to follow. The portal
is almost entirely personal, per-member data, so we gain little from it. We use the
classic model (see `node_modules/next/dist/docs/01-app/02-guides/caching-without-cache-components.md`).

## D-004 Language stored in a cookie, not in the URL (2026-12-02)

next-intl can put the language in the URL (`/en/points`) or in a cookie. We use the cookie
`NEXT_LOCALE` (default `ms`) so links and routes stay simple and identical in both
languages. Files: `lib/i18n/` and `messages/`.

## D-005 Dark mode follows the device setting (2026-12-02)

Dark colours apply automatically when the phone or computer is in dark mode
(`prefers-color-scheme`). There's no toggle and no extra library. We can add a toggle later if
members ask for it.

## D-006 Club gold is `--gold`, not `--accent` (2026-12-02)

The spec names the gold token `--accent`. In shadcn/ui, `accent` is the grey hover
background for menus and ghost buttons, so setting it to gold would put gold on every
hover. That breaks the "gold only for achievements" rule. The gold is therefore `--gold`
(Tailwind: `bg-gold`, `text-gold`, `text-gold-foreground`), and `--accent` stays a quiet grey.
All other tokens use the spec's names and values. They live at the top of `app/globals.css`.

## D-007 Typography mapping (2026-12-02)

Inter loads with weights 400 and 600 only. Sizes: `text-2xl` = 28 px (overridden),
`text-xl` = 20 px, `text-base` = 16 px, `text-sm` = 14 px. `font-medium` (used inside
shadcn components) is mapped to 600 so no 500 weight is ever requested.

## D-008 Local database with Docker (2026-12-02) — superseded by D-013

The local stack is the Supabase CLI with Docker Desktop (`npm run db:start`), so migrations and RLS tests
run on each developer's machine before going to production. Supabase's `analytics`
service is disabled in `supabase/config.jsonc` to keep the stack light. The local upload
limit is 5 MiB to match production.

## D-009 Node.js 24 (2026-12-02)

CI and local development use Node 24 (`engines` allows ≥ 22). `@types/node` is v24 because
Vitest 5 requires it.

## D-010 `proxy.ts` instead of `middleware.ts` (2026-12-02)

Next.js 16 renamed Middleware to **Proxy**. The spec's "middleware" (redirect signed-out,
pending and not-onboarded users) will be `proxy.ts` in the project root (Phase 1).

## D-011 Google sign-in only; Microsoft deferred (2026-12-03)

Signing in with UTP Microsoft accounts needs an app registered in UTP's Entra directory
and **admin consent from UTP IT**, which we don't have. Members sign in with
**Continue with Google** only. Adding Microsoft later is one more button and the Azure
provider in Supabase; the steps are kept in `docs/SETUP.md` § 6.

## D-012 No "external" flag: every new user is a pending member (2026-12-03)

The spec flagged non-`@utp.edu.my` emails as external (alumni/advisor). With Google
sign-in almost every student uses a personal Gmail, so that rule would flag everyone.
Instead every new user gets `status = 'pending'`, `permission_level = 'member'`, and the
Secretary approves them. Alumni are `status = 'alumni'`; advisors hold the Penasihat
title (viewer). `profiles` has no `external` column and there is no `ALLOWED_EMAIL_DOMAIN`.

## D-013 One hosted Supabase project, no Docker (2026-12-03)

Replaces D-008. Development and production share the single free Supabase project, so
nobody needs Docker. Consequences:

- Migrations are written in `supabase/migrations/` and applied with `npm run db:push`
  (after `npx supabase login` and `npm run db:link -- --project-ref <ref>`). Never edit
  tables by hand in the dashboard: the migration files are the source of truth.
- RLS test scripts run inside `begin … rollback`, so they leave nothing behind.
- Demo data is clearly marked and removed with one script before real members join.
- Take care: a broken migration affects the live site. Test risky changes on a branch
  and read the SQL before pushing. A second free project can be added later if needed.

## D-014 Google picture kept separately from the uploaded photo (2026-12-03)

`profiles.avatar_url` stores the picture Google sends at sign-up; `profiles.photo_path`
is the photo the member uploads during onboarding (in the private `avatars` bucket).
The app shows the uploaded photo and falls back to the Google picture.

## D-015 Members see each other only through `directory_members()` (2026-12-03)

Row-Level Security works per row, not per column, so letting members `select` other
profiles would also expose student IDs and emergency contacts. Instead:

- a member can read only **their own** `profiles` row;
- exco_admin can read all rows (they approve members and need the details);
- everyone else uses the function `directory_members()`, which returns only public
  fields, and the phone number only when `show_phone` is on.

A function is used instead of a view because Supabase flags "security definer" views
as a security risk.

## D-016 Explicit GRANTs in every migration (2026-12-03)

This Supabase project doesn't automatically give the API roles access to new tables.
Every migration that creates a table must `GRANT` the statements the app needs
(see `20261203000300_phase1_grants.sql`), and RLS policies then pick the rows.
Signed-out visitors (`anon`) get nothing.

## D-017 Sign-up order: approve first, then onboarding (2026-12-03)

New users land on `/pending` until the Secretary approves them, then complete their
profile at `/onboarding` (outside the `(app)` layout, so there's no navigation until
it's done). Only `active` members can use the portal: pending, suspended and alumni
accounts all see `/pending` with a matching message. Rejecting a sign-up **deletes**
the account (we don't keep data of people who aren't members); they can sign up again.

## D-018 Admin functions are callable by signed-in users on purpose (2026-12-03)

Supabase's advisor warns that `approve_member`, `set_member_status`, `has_permission`
and similar `SECURITY DEFINER` functions can be called by any signed-in user. That's
intended: each one checks the caller's permission first and raises "Not allowed"
otherwise (covered by `supabase/tests/phase1_rls.sql`). Nobody can act on themselves
or on someone with a higher level, or hand out a level or title above their own.

## D-019 Advisors need base level "viewer" (2026-12-03)

Effective permission is the **highest** of base level and current-term titles, so a
member who is given the Penasihat (viewer) title still has their base `member` level.
For advisors, exco_admin sets the base level to Viewer on the member page.

## D-020 `npm test` starts Vitest through `scripts/vitest.mjs` (2026-12-03)

On Windows, VS Code can open terminals in `c:\…` (lower-case drive). Vitest then
loads itself twice and every test fails with "Cannot read properties of undefined
(reading 'config')". The small launcher restarts it from `C:\…`. No effect elsewhere.
