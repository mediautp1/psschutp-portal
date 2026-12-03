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

## D-021 QR codes are signed and checked inside the database (2026-12-04)

The spec signs QR codes with `qr_secret` plus an app secret (`QR_SIGNING_SECRET`)
and checks them in a server action. If the check lived in the app, a member could
call a "record attendance" database function directly and skip the QR. So both
signing (`session_qr`) and checking (`check_in`) happen in Postgres with the
per-session random `qr_secret`, which the app can't even read (column privileges).
`QR_SIGNING_SECRET` is therefore not needed and was removed from `.env.example`.
The QR holds a link (`/attendance/scan?c=…`) so a phone's normal camera works too.

## D-022 Who runs class: strict permission table (2026-12-04)

Chosen by the club: only trainer, exco_admin and super_admin can open sessions,
show the QR, mark attendance, close and cancel (`can_run_sessions()`). Plain exco
(e.g. Bendahari, Ketua Biro) cannot. Because a member's level is their _highest_
level, an exco member who also holds the Jurulatih title is still "exco" and cannot
run class. To let them, give them a trainer-level role in another way (e.g. base level).

## D-023 What counts as a "held" session (2026-12-04)

- Sessions are generated for every class day 14 days ahead (pg_cron, 00:05 MYT).
- Only sessions a trainer **opened and then closed** count. A session nobody
  opened stays "scheduled" and isn't counted; a cancelled one isn't counted.
- Open sessions close automatically when their end time passes (pg_cron, every
  5 min). Closing marks every active member who joined before the class and hasn't
  checked in as absent (not advisors with base level viewer).
- Check-in is allowed from 15 min before to 30 min after the start (settings);
  after the start it's "late". A class may end after midnight (22:00–00:00).
- Attendance % = (present + late) ÷ (held − excused). Streak = present/late
  sessions since the last absence (excused neither breaks nor extends it).

## D-024 Points ledger rules (2026-12-04)

- Every change is a new row; a trigger refuses UPDATE/DELETE/TRUNCATE, even for
  the database owner. Corrections are "reversal" rows (`reverses_id`, once only).
- Class points follow the attendance record: changing a status reverses the old
  entry and adds a new one. Cancelling a session reverses its points.
- `manual_adjust` (exco_admin, never for yourself, −100..+100, reason required)
  and `reverse_entry` (super_admin) exist now; their screens come in Phase 4.
- Check-in attempts are rate-limited to 10 per minute per member.

## D-025 QR decoder served from our own site (2026-12-04)

Phones without a built-in barcode reader (iPhone Safari, Firefox) need a WebAssembly
decoder. The scanner library would download it from a public CDN; instead
`scripts/copy-zxing.mjs` (runs on `npm install`) copies it to `public/zxing/`.

## D-026 Points breakdown uses simple bars, not a chart library (2026-12-04)

My Points shows four horizontal bars made with plain CSS. Recharts is kept for the
analytics dashboard (Phase 5), where real charts are needed.

## D-027 PUBLIC can't execute functions (2026-12-04)

Postgres lets everyone execute new functions by default. Migration
`20261204000200` removes that for the `public` schema (also for future functions);
`authenticated` and `service_role` get explicit grants. New functions meant for the
app must be granted to `authenticated` in their migration.

## D-028 Feed paging without React Query (2026-12-05)

The spec allows `@tanstack/react-query` for the feed. The first page is rendered on the
server and further pages (20 at a time) come from a server action when the end of the
list scrolls into view. That's enough without another library; reactions update
optimistically in the card itself.

## D-029 Photos use plain `<img>` with signed URLs (2026-12-05)

Post photos and avatars live in private buckets and are shown with signed URLs (valid
1 hour). We don't use `next/image`: Supabase image resizing is a paid feature, Vercel's
free image optimisation has a monthly quota, and photos are already compressed to WebP
(≤ 1600 px, ~250 KB) in the browser. Width/height are stored to avoid layout jumps.

## D-030 PWA without a plugin (2026-12-05)

Following the Next.js 16 PWA guide: `app/manifest.ts`, a small `public/sw.js` that only
shows push notifications (no offline caching: the portal needs the internet anyway),
and icons drawn from `public/logo.svg` by `app/pwa-icon/[size]` (so a new logo updates
them). Serwist was not needed. iPhone users must "Add to Home Screen" before they can
turn notifications on (Apple's rule, iOS 16.4+).

## D-031 How push notifications are sent (2026-12-05)

1. When a post is first published, a trigger adds it to `notification_outbox`.
2. Publishing from the composer sends at once (`after()` → `lib/push.ts`).
3. As a backup, and for scheduled posts, pg_cron runs `request_push_dispatch()` every
   minute; if anything is waiting it calls `POST /api/push/dispatch` through `pg_net`
   with a shared secret (Vercel `PUSH_DISPATCH_SECRET` = Vault `push_dispatch_secret`).
4. The site sends to everyone allowed to see the post (not the author) and deletes
   subscriptions the browser has dropped. Each post is sent once (claimed first).

The VAPID "subject" is the site address, so no personal email is shared with push
services.

## D-032 No announcement email for now (2026-12-05)

Chosen by the club: push notifications only. Resend's free plan can't email members
without a verified domain. Email can be added later (club Gmail SMTP or a UTP
subdomain) without changing the feed.

## D-033 Feed permissions (2026-12-05)

- Write announcements: exco and above (Project Directors for their own programme come
  with programmes in Phase 4). Authors edit their own; exco_admin edits, pins, hides
  and deletes any.
- Audience "exco" is visible to exco and above (not trainers). "program" posts are
  exco-only until Phase 4.
- Viewers (advisors) read but don't react or comment (spec: viewers write nothing).
- A comment can be hidden by its writer, the post's author, or any exco.
- At most 10 photos per post, 5 comments per minute per member.

## D-034 Functions are closed by default, with an allow-list test (2026-12-05)

D-027 wasn't enough: a per-schema `ALTER DEFAULT PRIVILEGES` can't remove Postgres's
built-in "everyone may execute" default, and Supabase also grants new functions to
signed-in users. Phase 3's internal `push_recipients` was briefly callable by members
(caught by the tests before any real data existed). Now the global default is closed,
and `supabase/tests/security_functions.sql` lists exactly which functions signed-in
users may call. A new app-facing function needs a GRANT in its migration **and** an
entry in that list.

## D-035 Start the dev server from `C:\` on Windows (2026-12-05)

Like Vitest (D-020), `next dev` misbehaves when started from a lower-case `c:\…` path:
pages kept reloading in a loop. Start it from a terminal whose path begins with `C:\`
(e.g. PowerShell `Set-Location C:\Users\…\psschutp-portal; npm run dev`).

## D-036 Programs and Project Directors (2026-12-06)

- Exco create a program and pick its Project Director. A trigger keeps a
  "prog_director" row for the director in the contributor list.
- The director (even a plain member) or any exco adds contributors, chooses each
  person's program role and effort, and submits. Submitting locks the list.
- Program statuses: active (being prepared) → submitted → approved, or sent back to
  active with a note, or rejected (final).
- Points per person = role points + effort (below = −2, met = 0, exceeded = +3 with
  the seeded rules), computed by the database on approval; the screen shows the same
  numbers live (`lib/points.ts`, unit-tested).

## D-037 The director doesn't rate themselves (2026-12-06)

Chosen by the club: the director's own row starts at "met" and only the approving
exco_admin can change its effort (`review_set_effort`). Nobody approves a program
they directed or submitted (`cannot_approve_own`).

## D-038 Performances (2026-12-06)

Trainers and above (the spec's "trainer ✓, exco ✓") record a performance, its
participants (lead / performer / reserve / crew) and photos, and submit it. Photos
can still be added after approval. Members only see approved performances (Club →
Performances).

## D-039 Placing bonus (2026-12-06)

1st/2nd/3rd place adds the placing bonus to the lead and performers only (not
reserve or crew), as a separate "bonus" ledger entry, once per participant (one row
per participant per performance).

## D-040 Reversing an approval (2026-12-06)

Chosen by the club: super_admin can reverse an approved program or performance. All
its points are taken back with correction entries (the ledger is never edited) and it
returns to "active" so it can be fixed and submitted again; the reason is kept.

## D-041 Leaderboard (2026-12-06)

`leaderboard()` ranks active members (not advisors) by points this term or all time,
optionally for one year of study, with equal points sharing a rank. Members who opt
out are listed as "Ahli" without name, photo or id; you always see your own row (within
the chosen year). Top 3 are highlighted in gold.

## D-042 Points statement and public verification (2026-12-06)

Each statement PDF download is recorded in `points_statements` with a snapshot of the
totals and the current Setiausaha's name. Its QR code links to `/verify/<id>`, which
anyone can open (chosen by the club) and which shows only name, term, totals, number of
entries, signer and date. The PDF uses the built-in Helvetica font (no font download).

## D-043 CSV exports and approval notifications (2026-12-06)

- `/api/export/<name>` (members, attendance, sessions, points, programs, performances)
  uses the member's own session, so RLS still limits rows. Files have a UTF-8 BOM for
  Excel, and cells that look like formulas are made safe.
- Approving a program or performance queues a push notification for each person
  ("+N mata"), sent by the same dispatcher as announcements.
- Project Directors can post announcements to their own program's members.
