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

## D-008 Local database with Docker (2026-12-02)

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
