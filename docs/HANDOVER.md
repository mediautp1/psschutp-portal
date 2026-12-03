# Handover guide

For the next Tech Lead. Keep this up to date. It's finished in Phase 5; until then
it records what exists so far.

## Accounts

All services are owned by the **club Gmail account** so they pass from committee to
committee. Never create club services on a personal account.

| Service       | Account / owner | What it's for                 | Notes                     |
| ------------- | --------------- | ----------------------------- | ------------------------- |
| Gmail         | club Gmail      | Owns every other account      | Recovery codes: _(where)_ |
| GitHub        | `mediautp1`     | Code, CI                      |                           |
| Supabase      | club Gmail      | Database, login, file storage | Free plan, Singapore      |
| Vercel        | club Gmail      | Hosting                       | Hobby (free)              |
| Google Cloud  | club Gmail      | "Continue with Google"        |                           |
| Email sending | _(fill in)_     | Notification emails           |                           |

## Where secrets are kept

- **Production values** live in Vercel → Project → Settings → Environment Variables,
  and in Supabase → Authentication → Providers.
- **Master copy:** _(decide: e.g. a password manager vault shared by Tech Lead + Setiausaha)._
- **Supabase Vault** (Project Settings → Vault) holds `site_url` and
  `push_dispatch_secret`; the second must equal `PUSH_DISPATCH_SECRET` in Vercel.
- Changing the VAPID keys signs everyone out of notifications: members must turn
  them on again on the Profile page. Only change them if the private key leaks.
- Never in the repo, chat groups or screenshots.

## Things that expire (put them in the club calendar)

| What            | Expires | How to renew |
| --------------- | ------- | ------------ |
| _(nothing yet)_ |         |              |

## Scheduled jobs (Supabase pg_cron)

| Job                       | When            | What it does                                                                    |
| ------------------------- | --------------- | ------------------------------------------------------------------------------- |
| `generate-class-sessions` | Daily 00:05 MYT | Creates class sessions 14 days ahead from Settings (class days, times, venue)   |
| `auto-close-sessions`     | Every 5 minutes | Closes open sessions after their end time and marks non-attenders absent        |
| `publish-scheduled-posts` | Every 5 minutes | Publishes announcements whose scheduled time has come                           |
| `request-push-dispatch`   | Every minute    | If notifications are waiting, asks the site (`/api/push/dispatch`) to send them |

See them in Supabase → Integrations → Cron (or `select * from cron.job`).

## Yearly / per-term tasks

_(Completed in Phase 5: new term, handover wizard, backup restore, monthly checklist.)_
