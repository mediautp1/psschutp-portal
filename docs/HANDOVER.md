# Handover guide

For the next Tech Lead. Keep this up to date. It's finished in Phase 5; until then
it records what exists so far.

## Accounts

All services are owned by the **club Gmail account** so they pass from committee to
committee. Never create club services on a personal account.

| Service             | Account / owner | What it's for                 | Notes                     |
| ------------------- | --------------- | ----------------------------- | ------------------------- |
| Gmail               | _(fill in)_     | Owns every other account      | Recovery codes: _(where)_ |
| GitHub              | _(fill in)_     | Code, CI                      |                           |
| Supabase            | _(fill in)_     | Database, login, file storage | Free plan, Singapore      |
| Vercel              | _(fill in)_     | Hosting                       | Hobby (free)              |
| Microsoft Entra app | _(fill in)_     | "Continue with Microsoft"     | Secret expires _(date)_   |
| Google Cloud        | _(fill in)_     | "Continue with Google"        |                           |
| Email sending       | _(fill in)_     | Notification emails           |                           |

## Where secrets are kept

- **Production values** live in Vercel → Project → Settings → Environment Variables,
  and in Supabase → Authentication → Providers.
- **Master copy:** _(decide: e.g. a password manager vault shared by Tech Lead + Setiausaha)._
- Never in the repo, chat groups or screenshots.

## Things that expire (put them in the club calendar)

| What                          | Expires  | How to renew                                     |
| ----------------------------- | -------- | ------------------------------------------------ |
| Microsoft Entra client secret | _(date)_ | docs/SETUP.md § 6, step "Create a client secret" |

## Yearly / per-term tasks

_(Completed in Phase 5: new term, handover wizard, backup restore, monthly checklist.)_
