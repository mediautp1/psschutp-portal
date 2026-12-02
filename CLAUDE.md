# Build Prompt: PSSCHUTP Portal

> Paste this whole file into Claude Code as your first message, or save it as `CLAUDE.md` in the root of an empty project folder and say: **"Read CLAUDE.md and start Phase 0."**

---

## 0. Your role and how to work

You are the lead full-stack engineer building the **PSSCHUTP Portal**, a members' dashboard for **Persatuan Seni Silat Cekak Hanafi, Universiti Teknologi PETRONAS (UTP)**, a university silat club in Malaysia.

Working rules:

1. **Build in phases (Section 12).** Finish one phase, run the checks, commit, then give me a short summary and wait for my "continue" before starting the next phase.
2. **Free tiers only.** Never add a paid service, paid API, or anything that needs a credit card. If something seems to need one, stop and propose a free alternative.
3. **Security lives in the database.** Every permission rule is enforced with Supabase Row-Level Security (RLS) and `SECURITY DEFINER` functions, not only by hiding buttons in the UI.
4. **Ask before guessing** on anything that changes the data model or the points rules. For small UI choices, decide yourself and mention it.
5. **Keep it simple.** Prefer fewer dependencies, server components, and plain SQL over clever abstractions. A student who takes over next year must be able to understand the code.
6. **Commit often** using Conventional Commits (`feat:`, `fix:`, `chore:`…). One commit per logical change.
7. **Write things down.** Keep `README.md`, `docs/HANDOVER.md` and `docs/DECISIONS.md` up to date as you go.
8. When you need something only I can do (create accounts, paste keys, ask UTP IT), give me exact step-by-step instructions and wait.

---

## 1. Product summary

A mobile-first web app (installable PWA) where club members:

- sign in with their **UTP Microsoft account** or **Google**, with no passwords or registration form;
- hold **titles** (President, VP, Head of Department, etc.) that decide what they can do;
- **check in to silat class** every Tuesday and Wednesday by scanning a rotating QR code, and earn points;
- read a **Facebook-style announcement feed** with photos;
- earn points for **program contributions** recorded by each program's Project Director;
- earn points for **silat performances** (persembahan);
- see a **points ledger, leaderboard and downloadable points statement**;
- browse an **organisational chart** with photos, phone (WhatsApp/call) and email;
- plus calendar/RSVP, membership fees, document library, polls, certificates, an analytics dashboard and an audit log.

Target scale: up to ~300 active members, ~20 exco, several years of history. Users are university students, mostly on Android/iPhone at the training hall.

---

## 2. Tech stack (fixed — do not substitute without asking)

| Concern | Choice |
| --- | --- |
| Framework | **Next.js (latest stable, App Router) + TypeScript (strict)** |
| Styling | **Tailwind CSS + shadcn/ui**, icons from **lucide-react** |
| Backend | **Supabase** (Postgres, Auth, Storage, RLS, pg_cron) via `@supabase/ssr` and `@supabase/supabase-js` |
| Auth providers | Supabase Auth: **Azure (Microsoft Entra ID)** and **Google** |
| Forms/validation | `react-hook-form` + `zod` |
| Data fetching | Server Components + Server Actions; `@tanstack/react-query` only where client caching is needed (feed, leaderboard) |
| Dates | `date-fns` + `date-fns-tz`, timezone **Asia/Kuala_Lumpur** everywhere |
| i18n | `next-intl`, **Bahasa Melayu default**, English toggle |
| QR | `qrcode` (generate) + `@yudiel/react-qr-scanner` or `html5-qrcode` (scan) |
| Image upload | `browser-image-compression` → WebP, max 1600 px wide, target ≤ 250 KB |
| Charts | `recharts` |
| PDF | `@react-pdf/renderer` (points statement, certificates) |
| PWA | A maintained Next.js PWA plugin (e.g. Serwist) + Web Push via `web-push` and VAPID keys |
| Email | Resend free plan, configured as Supabase custom SMTP |
| Hosting | **Vercel Hobby** (non-commercial club use); Cloudflare Pages as fallback |
| Tests | **Vitest** (unit), **Playwright** (e2e for key flows), SQL test scripts for RLS |
| Tooling | ESLint, Prettier, Supabase CLI (local dev + migrations), GitHub Actions |

---

## 3. Repository structure

```
/
├─ app/
│  ├─ (auth)/sign-in/            # sign-in page
│  ├─ auth/callback/route.ts     # OAuth callback
│  ├─ (app)/                     # signed-in layout (bottom nav / sidebar)
│  │  ├─ page.tsx                # Home feed
│  │  ├─ attendance/             # scan + my history
│  │  ├─ points/                 # my points + leaderboard
│  │  ├─ club/                   # org chart, directory, calendar, documents
│  │  ├─ profile/                # my profile, history, statement PDF
│  │  ├─ onboarding/             # first-time profile completion
│  │  └─ admin/                  # exco-only area
│  │     ├─ members/  titles/  terms/  sessions/  programs/
│  │     ├─ performances/  approvals/  point-rules/  fees/
│  │     ├─ posts/  documents/  analytics/  audit/  settings/
│  ├─ pending/                   # "awaiting approval" screen
│  └─ api/                       # route handlers (push subscribe, cron hooks, PDF)
├─ components/ (ui/ = shadcn, plus feature folders)
├─ lib/ (supabase clients, auth helpers, permissions, qr, points, i18n, utils)
├─ messages/ (ms.json, en.json)
├─ supabase/
│  ├─ migrations/                # numbered SQL migrations
│  ├─ seed.sql                   # titles, point rules, sample term, demo data
│  └─ tests/                     # RLS test scripts
├─ tests/ (unit + e2e)
├─ .github/workflows/ (ci.yml, keepalive.yml, backup.yml)
├─ docs/ (HANDOVER.md, DECISIONS.md, SETUP.md)
└─ .env.example
```

`.env.example` must list every variable with a comment: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only, never in client bundles), `QR_SIGNING_SECRET`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `RESEND_API_KEY`, `NEXT_PUBLIC_SITE_URL`, `ALLOWED_EMAIL_DOMAIN=utp.edu.my`.

---

## 4. Authentication

- Sign-in page: club logo, club name, two full-width buttons: **Continue with Microsoft** and **Continue with Google**. No email/password form.
- Microsoft: Supabase `azure` provider, scopes `openid email profile` only, tenant URL `https://login.microsoftonline.com/common/v2.0` (multi-tenant) so UTP accounts work. Write in `docs/SETUP.md` the exact steps to register the app in the Microsoft Entra portal (free), set the redirect URI, and a ready-to-send email to UTP IT asking for **admin consent for basic sign-in permissions only**.
- Google: standard Supabase Google provider; document Google Cloud Console steps.
- On first sign-in, a trigger on `auth.users` creates a `profiles` row:
  - email ends with `@utp.edu.my` → `status = 'pending'`, `permission_level = 'member'`;
  - any other email → `status = 'pending'` and flagged `external = true` (alumni/advisor), needs exco approval;
  - copy name and avatar from provider metadata.
- Middleware: unauthenticated → `/sign-in`; `status = 'pending'` → `/pending` (friendly page: "Your membership is awaiting approval by the Secretary"); `status = 'active'` with incomplete profile → `/onboarding`.
- Onboarding collects: full name, student ID, programme, year of study, phone (Malaysian format, validated), emergency contact name + phone, profile photo, consent checkbox (PDPA 2010 notice explaining what is stored and who sees it), and a "show my phone number to members" toggle (default on).
- First Super Admin is set by an SQL command documented in `SETUP.md` (by email).

---

## 5. Roles, titles and permissions

Separate **title** (display name, changes every term) from **permission level** (fixed list).

Permission levels (Postgres enum `permission_level`), lowest to highest:
`viewer` (advisor) · `member` · `trainer` · `exco` · `exco_admin` · `super_admin`.

`project_director` is **not** a global level: it is derived — a user is a Project Director for a program if `programs.director_id = auth.uid()`.

A user's effective permission = the highest of: their base `profiles.permission_level` and the levels of all titles they hold in the **current term**.

Seed titles (editable in admin): Penasihat (viewer), Yang Dipertua (exco_admin), Naib Yang Dipertua (exco_admin), Setiausaha (exco_admin), Penolong Setiausaha (exco), Bendahari (exco), Penolong Bendahari (exco), Ketua Biro Latihan (exco), Ketua Biro Publisiti & Multimedia (exco), Ketua Biro Kebajikan (exco), Ketua Biro Program (exco), Jurulatih (trainer), Ahli Biro (member), Ahli (member), Tech Lead (super_admin).

Permission matrix (enforce in RLS + server actions):

| Action | member | trainer | PD (own program) | exco | exco_admin | super_admin |
| --- | --- | --- | --- | --- | --- | --- |
| View feed, org chart, own points, leaderboard | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| QR check-in | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Open/cancel sessions, show QR, manual attendance | | ✓ | | | ✓ | ✓ |
| Record program contributions | | | ✓ | ✓ | ✓ | ✓ |
| Record performance participants | | ✓ | | ✓ | ✓ | ✓ |
| Post announcements | | | ✓ (program audience) | ✓ | ✓ | ✓ |
| Approve points (not own submission) | | | | | ✓ | ✓ |
| Approve members, assign titles, manage terms | | | | | ✓ | ✓ |
| Record fees | | | | Bendahari titles | ✓ | ✓ |
| Edit point rules, settings, view audit log | | | | | | ✓ |

`viewer` can read everything a member can plus analytics, and cannot write anything.

Implement `public.current_permission()` and `public.has_permission(min permission_level)` as `STABLE SECURITY DEFINER` SQL functions and use them in all policies. Mirror the logic in `lib/permissions.ts` for UI only.

---

## 6. Data model

Write as Supabase migrations. All tables: `id uuid primary key default gen_random_uuid()`, `created_at timestamptz default now()`, `updated_at` with trigger where rows are edited. RLS **enabled on every table**. Add indexes on all foreign keys and common filters.

- **profiles** (id = auth.users.id): email, full_name, student_id (unique, nullable until onboarding), programme, year_of_study, phone, show_phone bool, emergency_name, emergency_phone, photo_path, silat_level_id, status (`pending|active|alumni|suspended`), external bool, permission_level, locale, leaderboard_opt_out bool, pdpa_consent_at, joined_at.
- **silat_levels**: name, display_order (configurable; seed with placeholders "Peringkat 1…4" and let exco rename).
- **terms**: name (e.g. "Sesi 2026/2027"), start_date, end_date, is_current (only one true — partial unique index).
- **titles**: name_ms, name_en, permission_level, bureau, parent_title_id (org-chart tree), display_order, active.
- **title_assignments**: profile_id, title_id, term_id; unique (profile_id, title_id, term_id).
- **class_sessions**: date, start_time, end_time, venue, kind (`regular|extra`), status (`scheduled|open|closed|cancelled`), cancel_reason, qr_secret (random, server-only column — revoke select from clients), created_by.
- **attendance**: session_id, profile_id, status (`present|late|excused|absent`), method (`qr|manual`), checked_in_at, marked_by, excuse_reason; **unique (session_id, profile_id)**.
- **programs**: name, description, start_date, end_date, director_id, status (`planning|active|submitted|approved|rejected`), submitted_at, approved_by, approved_at, review_note.
- **program_roles**: program_id, profile_id, role_key (FK to point_rules.activity_key), effort (`below|met|exceeded`), note, computed_points.
- **performances**: name, date, venue, organiser, type (`rasmi|pertandingan|demonstrasi|kebudayaan`), placing (`1|2|3|null`), status (same as programs), submitted_by, approved_by, approved_at, photos via post_media-like table **performance_media**.
- **performance_participants**: performance_id, profile_id, part (`lead|performer|reserve|crew`), computed_points.
- **point_rules**: source (`class|program|performance|bonus`), activity_key (unique), label_ms, label_en, points int, min_adjust int, max_adjust int, active.
- **points_ledger** (append-only): profile_id, points int (may be negative), source_type (`class|program|performance|bonus|manual|reversal`), source_id uuid, term_id, reason, awarded_by, approved_by, reverses_id (nullable FK to self), created_at. **No UPDATE or DELETE allowed for anyone** (RLS + revoke + trigger that raises).
- **posts**: author_id, body (markdown, max 5,000 chars), category (`latihan|program|persembahan|makluman|pencapaian`), audience (`all|exco|program`), program_id, pinned, status (`draft|scheduled|published`), publish_at, hidden.
- **post_media**: post_id, storage_path, width, height, display_order (max 10 per post).
- **post_reactions**: post_id, profile_id, type (`like|love|salute|fire`); unique (post_id, profile_id).
- **post_comments**: post_id, profile_id, body (max 1,000), hidden.
- **events**: title, description, kind (`class|program|performance|meeting|other`), starts_at, ends_at, venue, linked program/performance id, rsvp_enabled.
- **event_rsvps**: event_id, profile_id, response (`going|maybe|not_going`); unique pair.
- **fees**: profile_id, term_id, amount_myr numeric(8,2), paid_at, method, recorded_by, note; unique (profile_id, term_id).
- **documents**: title, category (`minit|sop|templat|perlembagaan|lain`), storage_path, visibility (`all|exco`), uploaded_by.
- **polls**, **poll_options**, **poll_votes** (one vote per member per poll; optional anonymous flag hides voter in exports).
- **feedback**: body, anonymous bool, profile_id nullable, status.
- **push_subscriptions**: profile_id, endpoint, p256dh, auth.
- **settings** (single row): class_days (default Tue, Wed), class_start_time, class_end_time, default_venue, checkin_open_minutes_before (15), late_after_minutes (0), checkin_close_minutes_after (30), attendance_warning_threshold (50).
- **audit_log**: actor_id, action, table_name, row_id, before jsonb, after jsonb, at. Populate with a generic trigger on: profiles (status/permission changes), title_assignments, points_ledger, point_rules, programs, performances, fees, settings.

Views:
- `member_points_summary`: profile_id, term_total, lifetime_total, class_total, program_total, performance_total, other_total.
- `attendance_summary`: profile_id, term_id, sessions_held, present, late, excused, absent, attendance_pct (excused sessions excluded from denominator), current_streak.

Storage buckets: `avatars` (public read to signed-in users), `post-media`, `performance-media`, `documents` (private, signed URLs). Storage RLS mirrors table RLS. Reject files > 5 MB server-side; only image MIME types for media buckets, PDF/DOCX/XLSX for documents.

---

## 7. Points engine

Seed `point_rules` (editable later by super_admin):

| activity_key | source | points | adjust range |
| --- | --- | --- | --- |
| class_present | class | 2 | — |
| class_late | class | 1 | — |
| class_excused | class | 0 | — |
| class_perfect_month | bonus | 5 | — |
| prog_director | program | 20 | −2..+3 |
| prog_core (deputy/secretary/treasurer) | program | 15 | −2..+3 |
| prog_unit_head | program | 10 | −2..+3 |
| prog_committee | program | 6 | −2..+3 |
| prog_volunteer | program | 3 | −2..+3 |
| perf_lead | performance | 15 | — |
| perf_performer | performance | 10 | — |
| perf_reserve_crew | performance | 5 | — |
| perf_place_1 / 2 / 3 | bonus | 15 / 10 / 5 | — |

Effort mapping: below = min_adjust, met = 0, exceeded = max_adjust.

Rules:
- Points are written **only** by `SECURITY DEFINER` functions: `award_class_points(attendance_id)`, `approve_program(program_id, note)`, `approve_performance(performance_id, note)`, `manual_adjust(profile_id, points, reason)`, `reverse_entry(ledger_id, reason)`.
- Class points post immediately when attendance is recorded; changing an attendance status posts a reversal + new entry, never an edit.
- Program/performance points post only on approval. **The approver must not be the submitter or the director** (raise an exception).
- Each ledger row stores the `term_id` current at award time; leaderboard uses current term; lifetime uses all.
- Perfect-month bonus: a pg_cron job on the 1st of each month awards it to members present/late at every non-cancelled session in the previous month (idempotent — never double-award).
- Members can press **"Query this entry"** on any ledger row → creates a `feedback` item linked to that entry for exco.

---

## 8. Feature specs and acceptance criteria

### 8.1 Class attendance
- pg_cron job daily at 00:05 MYT creates `class_sessions` for upcoming class days 14 days ahead (idempotent, uses settings).
- Trainer/exco_admin sees **Today's session** card → **Open session** → full-screen QR view.
- QR payload = `sessionId.window.signature` where `window = floor(unix_seconds / 30)` and signature = HMAC-SHA256(`qr_secret` + `QR_SIGNING_SECRET`, sessionId + window), truncated. QR refreshes every 30 s with a visible countdown. Accept current and previous window only (≤ 60 s grace).
- Member taps **Imbas untuk hadir / Scan to check in** → camera → server action `check_in(payload)` validates signature, session open, within check-in window, user active; sets `present` or `late`; idempotent (second scan shows "Already checked in ✓").
- Manual mode: trainer sees searchable checklist of active members with status buttons (Present, Late, Excused + reason, Absent).
- Closing a session (manually or automatically at close time) marks remaining active members `absent` (no points).
- Cancel session with reason → removed from attendance % calculations; optional announcement auto-draft.
- Member page: term %, streak, last 20 sessions with status chips (green/amber/grey/red).
- Admin: per-session list, per-member table, term trend line chart, "below threshold" list with WhatsApp quick-link.
- ✅ Acceptance: a screenshot of a QR older than 60 s is rejected; double scan creates one record and one ledger entry; excused does not reduce %.

### 8.2 Announcement feed
- Home = pinned posts, then reverse-chronological published posts the user may see (audience rules in RLS), infinite scroll (20 per page).
- Composer (exco, PD for own program): markdown text, up to 10 images (compressed client-side, upload progress, reorder, remove), category, audience, pin, save draft, schedule (`publish_at`; pg_cron publishes every 5 min).
- Image grid like Facebook (1, 2, 3, 4+ layouts), tap → full-screen swipe viewer.
- Reactions (one per user, changeable), comments (author or exco can hide).
- On publish: web push to subscribed members in the audience; optional "also email" checkbox for exco_admin.
- ✅ Acceptance: a member cannot see `exco` posts via the API; a 6 MB photo uploads as ≤ 300 KB WebP.

### 8.3 Program contributions
- exco creates program and selects Project Director (searchable member picker).
- PD screen: add members → choose role (from program point rules) → effort → note; live preview of points per person; save draft; **Submit for approval** (locks editing).
- Approvals queue (exco_admin): see the list, edit/return with note, or approve → points posted, director and members notified.
- Profile shows contribution history.
- ✅ Acceptance: PD cannot approve own program; PD cannot edit other programs; approved program cannot be edited (only reversed by super_admin).

### 8.4 Performances
- Create performance (trainer/exco): details, type, placing, photos, participants with part.
- Submit → same approval flow → points posted (part points + placing bonus for all performers/lead).
- Public-style **Performance portfolio** page (signed-in) listing approved performances with photos.
- ✅ Acceptance: placing bonus applied once per participant.

### 8.5 Points and leaderboard
- **My Points**: term total, lifetime total, donut or bar breakdown by source, full ledger list with filters.
- **Leaderboard**: tabs This term / All time; filter by year of study; top 3 highlighted in gold; opted-out members shown as "Ahli" without name/photo; your own rank always shown.
- **Points statement PDF**: club header, member details, term + lifetime totals, table of entries, generated date, verification QR linking to `/verify/[statementId]` that confirms authenticity; signed by current Setiausaha title holder name.

### 8.6 Organisational chart and directory
- Org chart for selected term (default current) built from `titles.parent_title_id` tree: Penasihat → Yang Dipertua → Naib YDP → Setiausaha / Bendahari → Ketua Biro → Ahli Biro. Responsive: tree on desktop, collapsible grouped list on mobile.
- Card: photo, name, title, buttons **WhatsApp** (`https://wa.me/60…` normalised), **Call** (`tel:`), **Email** (`mailto:`); phone hidden if `show_phone = false`.
- Directory: searchable list of active members (name, programme, year, level).
- ✅ Acceptance: switching to last term shows that term's exco.

### 8.7 Extras
- **Calendar + RSVP**: month and list views; classes, programs, performances, meetings; RSVP; "Add to Google Calendar" link and `.ics` download.
- **Members admin**: approve/reject pending, suspend, mark alumni, assign titles per term, bulk CSV import/export.
- **Terms admin + handover wizard**: create next term → copy title structure → assign new holders → set current. Old assignments remain for history.
- **Fees**: Bendahari marks paid per term, amount, method; unpaid list; CSV export; member sees own status.
- **Documents**: upload, categorise, visibility; signed download URLs.
- **Polls & feedback**: quick polls with deadline; anonymous feedback inbox for exco.
- **Certificates**: PDF participation certificate per approved program/performance participant.
- **Analytics (exco/viewer)**: active members, new members this term, attendance trend, points awarded by source per month, top 10 contributors, fee collection %.
- **Audit log viewer (super_admin)**: filter by table, actor, date; before/after diff.
- **Settings (super_admin)**: class days/times/venue, check-in windows, thresholds, point rules editor.
- **Exports**: every admin table has CSV export.

---

## 9. Design system

Minimalist, calm, lots of white space, one club colour, gold only for achievements.

Define as CSS variables in `globals.css` and wire into Tailwind/shadcn theme (light + dark):

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--primary` | `#7A1F2B` (Silat Maroon) | `#C2414F` | primary buttons, active nav, links |
| `--primary-hover` | `#5C1620` | `#D35A67` | hover/pressed |
| `--accent` | `#C9A227` (Keris Gold) | `#D4B048` | points badges, top-3, achievements only |
| `--foreground` | `#1C1917` | `#FAFAF9` | text |
| `--muted-foreground` | `#78716C` | `#A8A29E` | captions, dates |
| `--background` | `#FAFAF9` | `#0C0A09` | page |
| `--card` | `#FFFFFF` | `#1C1917` | cards, dialogs |
| `--border` | `#E7E5E4` | `#292524` | borders, dividers |
| `--success` | `#15803D` | `#22C55E` | present, approved |
| `--warning` | `#B45309` | `#F59E0B` | late, pending |
| `--destructive` | `#B91C1C` | `#EF4444` | absent, rejected, errors |

Keep these in one file so the club can swap colours to match its logo.

- Font: **Inter** via `next/font/google`; sizes 28/20/16/14 px; weights 400 and 600 only.
- Cards: `rounded-xl` (12 px), 1 px border, no heavy shadows. 8 px spacing grid, 16–24 px padding.
- Icons: Lucide, outline, 20 px.
- **Mobile**: fixed bottom nav with 5 tabs — Utama (Home), Kehadiran (Attendance), Mata (Points), Kelab (Club), Profil (Profile). **Desktop (≥ 1024 px)**: same items in a left sidebar + "Admin" section for exco.
- One primary action per screen. Large tap targets (≥ 44 px). Skeleton loaders, friendly empty states, toast feedback.
- Accessibility: WCAG 2.1 AA contrast, keyboard navigable, labels on all inputs, `prefers-reduced-motion` respected.
- Placeholder logo: simple maroon circle monogram "PSSCH" until the real logo is supplied at `public/logo.svg`.
- All UI strings through `next-intl` (`messages/ms.json`, `messages/en.json`). Dates in Malay/English format with MYT.

---

## 10. Non-functional requirements

- **Performance**: Lighthouse mobile ≥ 90 for Performance, Accessibility, Best Practices; images via `next/image` with Supabase loader; paginate everything.
- **Security**: RLS on every table; service role key only in server code; zod validation on every server action; rate-limit check-in and comment actions (simple per-user DB check); CSP headers; no PII in logs.
- **Privacy (PDPA 2010)**: consent captured at onboarding; phone visible to signed-in members only and only if allowed; member can download their own data (JSON) and request deletion (flags for exco).
- **Free-tier fit**: Supabase 500 MB DB / 1 GB storage / 5 GB egress — compress images, cache with `revalidate`, avoid realtime subscriptions except the QR screen (use polling elsewhere).
- **Reliability**: GitHub Action `keepalive.yml` pings a lightweight Supabase endpoint every 3 days (free projects pause after 7 days idle). `backup.yml` runs weekly `pg_dump` with the DB connection string from secrets and uploads it as a workflow artifact (and documents how to restore).
- **Timezone**: all business logic in Asia/Kuala_Lumpur.

---

## 11. Testing and CI

- `supabase/tests/`: SQL scripts that impersonate each role (`set local role authenticated; set local request.jwt.claims …`) and assert allowed/denied for every table and points function. **RLS tests must pass before each phase is considered done.**
- Vitest: QR signing/validation, points calculation, permission helper, phone normalisation, attendance % and streak.
- Playwright (using a seeded local Supabase and a test login helper): member check-in, PD submit → admin approve → points visible, post with image appears in feed, leaderboard opt-out.
- `ci.yml`: install, typecheck, lint, unit tests, build on every push/PR.
- `seed.sql`: 1 term, all titles, point rules, settings, 30 demo members with varied titles, 8 past sessions with attendance, 2 programs (one approved), 1 performance, 5 posts. Demo data clearly marked and removable with one script.

---

## 12. Build phases (stop after each and report)

**Phase 0 — Setup**
Scaffold Next.js + TS + Tailwind + shadcn + ESLint/Prettier; Supabase CLI local project; folder structure; design tokens; i18n skeleton; `.env.example`; README; `docs/SETUP.md` with exact steps for me to create: club Gmail, GitHub repo, Supabase project, Vercel project, Microsoft Entra app, Google OAuth client, Resend account. CI workflow. Deploy a "Hello PSSCHUTP" page to Vercel.

**Phase 1 — Auth, profiles, roles**
Migrations for profiles, terms, titles, title_assignments, silat_levels, settings, audit_log; permission functions; RLS + tests; sign-in page; OAuth callback; middleware; pending page; onboarding; members admin (approve, assign titles, terms); app shell with bottom nav/sidebar; profile page.

**Phase 2 — Attendance and points**
class_sessions, attendance, point_rules, points_ledger, summary views; pg_cron session generator; QR generation/validation; scanner; manual marking; close/cancel; My Points page; attendance history; RLS + unit tests.

**Phase 3 — Feed and org chart**
posts, media, reactions, comments; composer with compression; scheduled publishing; PWA install + web push; org chart by term; directory.

**Phase 4 — Programs, performances, leaderboard**
programs, program_roles, performances, participants; PD workflow; approvals queue; leaderboard; points statement PDF with verify page; performance portfolio; CSV exports.

**Phase 5 — Extras and launch hardening**
Calendar/RSVP, fees, documents, polls/feedback, certificates, analytics, audit viewer, settings editor, perfect-month bonus job, keepalive + backup workflows, Lighthouse/accessibility pass, Playwright suite green, `docs/HANDOVER.md` final (accounts, secrets location, how to add a new term, how to restore a backup, monthly maintenance checklist).

At the end of each phase report: what was built, how to test it manually (click-by-click), anything I need to do, and known limitations.

---

## 13. Definition of done

- All phases complete, CI green, RLS tests green, Playwright suite green.
- Deployed on Vercel with Microsoft (or Google fallback) sign-in working against production Supabase.
- No paid services; monthly cost RM0.
- A new student developer can set up locally in under 30 minutes by following `README.md`.

**Start now with Phase 0.** Before writing code, show me a one-screen summary of your Phase 0 plan and list any questions.

---

## 14. Notes for agents

This project uses Next.js 16, which has breaking changes (for example `middleware.ts` is now `proxy.ts`). Read @AGENTS.md and the bundled docs in `node_modules/next/dist/docs/` before writing Next.js code. Project decisions live in `docs/DECISIONS.md`.
