# Setup guide: accounts and production

Step-by-step instructions for creating everything the portal needs. Everything here is
**free** and none of it needs a credit card. If any page asks for card details,
stop: you've taken a wrong turn.

Do the sections in order. Tick the boxes as you go. Wherever you see
`<project-ref>` or `<app>`, replace it with your real value (they're explained in the
step that creates them).

| #   | What                                       | Needed for      |
| --- | ------------------------------------------ | --------------- |
| 0   | ~~Docker Desktop~~ (not used, D-013)       | —               |
| 1   | Club Gmail                                 | Owns everything |
| 2   | GitHub account + repository                | Phase 0         |
| 3   | Vercel project                             | Phase 0         |
| 4   | Supabase project                           | Phase 1         |
| 5   | Google sign-in (Google Cloud OAuth client) | Phase 1         |
| 6   | ~~Microsoft sign-in~~ (deferred, D-011)    | Later, optional |
| 7   | Resend (email)                             | Phase 3         |
| 8   | First Super Admin                          | Phase 1         |

---

## 0. Docker Desktop (local database)

> **Not used.** We develop against the one hosted Supabase project instead
> (`docs/DECISIONS.md` D-013). Skip this section. It's kept in case a future Tech Lead
> wants a local database again.

The local Supabase database runs in Docker. Free for personal and education use.

1. [ ] Open **PowerShell as Administrator** (Start → type `PowerShell` → right-click →
       _Run as administrator_) and run:

   ```powershell
   wsl --install
   ```

   Restart the laptop when it finishes.

2. [ ] Download **Docker Desktop for Windows** from
       <https://www.docker.com/products/docker-desktop/> and run the installer. Keep
       **"Use WSL 2 instead of Hyper-V"** ticked. Restart if asked.
3. [ ] Open Docker Desktop, accept the terms, skip sign-in (an account isn't needed), and
       wait for **Engine running** at the bottom left.
4. [ ] Optional: Settings → General → untick **Start Docker Desktop when you sign in** to
       save memory when you're not coding.
5. [ ] Test it. In the project folder run `npm run db:start`. The first time takes a few
       minutes. It ends by printing `API URL`, `Studio URL` and keys.

---

## 1. Club Gmail

One Google account that owns every club service, so ownership passes from committee to
committee instead of leaving with a graduating student.

1. [ ] Go to <https://accounts.google.com/signup> (sign out of your personal account first,
       or use a private window).
2. [ ] First name `PSSCH`, last name `UTP`. Choose an address such as
       `psschutp.portal@gmail.com` (pick another if taken).
3. [ ] Use a long, unique password. Store it somewhere the committee can recover it (e.g. a
       shared password-manager vault for the Tech Lead + Setiausaha).
4. [ ] Turn on **2-Step Verification** at <https://myaccount.google.com/security>, then
       generate **Backup codes** and store them with the password.
5. [ ] Add a recovery phone number held by a committee member. Update it at every handover.
6. [ ] Write the address in [HANDOVER.md](HANDOVER.md) → Accounts.

From now on, **sign up for every other service with this account**.

---

## 2. GitHub account and repository

### 2a. Create the club GitHub account

1. [ ] Go to <https://github.com/signup> and sign up with the **club Gmail**. Username e.g.
       `psschutp`.
2. [ ] Turn on two-factor authentication: Settings → Password and authentication.

> **Why not a GitHub Organization?** Vercel's free Hobby plan can't deploy private
> repositories owned by an organization. A normal account avoids that problem.

### 2b. Public or private repository?

Vercel Hobby only auto-deploys a **private** repository when the person who made the
commit is the Vercel account owner. With several student developers, deploys would
get blocked. A **public** repository has no such limit.

- **Public (recommended):** the code is visible to anyone, but nothing secret is in it.
  Keys live in Vercel and Supabase, and every permission is enforced by the database.
  Members' data is never in the repo.
- **Private:** only possible if every commit is made from the account that owns the
  Vercel project.

### 2c. Create the repository and push the code

The GitHub CLI (`gh`) is already installed on this laptop.

1. [ ] Open a **new** terminal (so it picks up `gh`), go to the project folder and run:

   ```bash
   gh auth login
   ```

   Choose **GitHub.com** → **HTTPS** → **Login with a web browser**, and sign in as the
   **club GitHub account** in the browser.

2. [ ] Tell Claude "gh is logged in". It will create the repository and push:

   ```bash
   gh repo create psschutp-portal --public --source . --remote origin --push
   ```

3. [ ] Optional: invite developers' personal GitHub accounts as collaborators: repo →
       Settings → Collaborators → Add people.

---

## 3. Vercel project (hosting)

1. [ ] Go to <https://vercel.com/signup>. Choose **Hobby** (personal / non-commercial).
       Name: `PSSCHUTP`.
2. [ ] **Continue with GitHub** → sign in as the **club GitHub account** → authorise.
3. [ ] **Add New… → Project** → find `psschutp-portal` → **Import**. (If it's not listed:
       **Adjust GitHub App Permissions** → allow the repository.)
4. [ ] Project name: `psschutp` (this gives `https://psschutp.vercel.app` if free).
       Framework preset: **Next.js** (auto-detected). Leave build settings as they are.
5. [ ] **Environment Variables** (for now, only this one):

   | Name                   | Value                                 |
   | ---------------------- | ------------------------------------- |
   | `NEXT_PUBLIC_SITE_URL` | `https://<app>.vercel.app` (your URL) |

6. [ ] Click **Deploy** and wait about 1 minute. Open the URL: you should see
       **Hello PSSCHUTP** with the maroon logo and a language button.
7. [ ] Every push to `main` now redeploys automatically.

_Fallback if Vercel ever stops being free for us: Cloudflare Pages (documented when
needed)._

---

## 4. Supabase project (database, login, storage)

1. [ ] Go to <https://supabase.com/dashboard/sign-up> → **Continue with GitHub** (club
       GitHub account).
2. [ ] Create an organization: name `PSSCHUTP`, type **Educational**, plan **Free**.
3. [ ] **New project**:
   - Name: `psschutp-portal`
   - Database password: click **Generate**, then copy it into the password vault. (You
     need it for backups and the CLI.)
   - Region: **Southeast Asia (Singapore)**: closest to Perak, so it's fastest.
   - Leave the security options at their defaults → **Create new project**. Wait about 2 minutes.
4. [ ] Note the **project ref**: the random letters in the dashboard URL
       `supabase.com/dashboard/project/<project-ref>`.
5. [ ] Click **Connect** (top bar) or **Project Settings → API Keys** and copy:
   - Project URL `https://<project-ref>.supabase.co`
   - **anon / publishable** key
   - **service_role / secret** key (**never** share this one)
6. [ ] Add them in **Vercel → Project → Settings → Environment Variables** (all
       environments), then **Deployments → ⋯ → Redeploy**:

   | Name                            | Value                     |
   | ------------------------------- | ------------------------- |
   | `NEXT_PUBLIC_SUPABASE_URL`      | Project URL               |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key    |
   | `SUPABASE_SERVICE_ROLE_KEY`     | service_role / secret key |

7. [ ] **Authentication → URL Configuration**:
   - Site URL: `https://<app>.vercel.app`
   - Redirect URLs → **Add URL**: `https://<app>.vercel.app/auth/callback` and
     `http://localhost:3000/auth/callback`
8. [ ] **Authentication → Sign In / Providers → Email**: turn **off** the Email provider
       (members only use Google).
9. [ ] Put the same three values in `.env.local` on your laptop (copy `.env.example` to
       `.env.local` first). This is the only database: your laptop and the live site
       both use it.
10. [ ] Link the CLI (in the project folder):

    ```bash
    npx supabase login
    npm run db:link -- --project-ref <project-ref>
    ```

    It asks for the database password from step 3. Claude uses this to push database
    migrations (`npm run db:push`).

11. [ ] **Push notifications (Phase 3).** In **Vercel → Settings → Environment
        Variables** add these three, copying each value from your `.env.local` (never
        paste them in chat), then **Deployments → ⋯ → Redeploy**:

    | Name                           | Value                                 |
    | ------------------------------ | ------------------------------------- |
    | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | from `.env.local`                     |
    | `VAPID_PRIVATE_KEY`            | from `.env.local` (secret)            |
    | `PUSH_DISPATCH_SECRET`         | from `.env.local` (secret)            |
    | `NEXT_PUBLIC_SITE_URL`         | `https://psschutp.vercel.app` (check) |

    The database also needs `site_url` and `push_dispatch_secret` in **Supabase →
    Project Settings → Vault**. Claude set these up; if you ever change
    `PUSH_DISPATCH_SECRET`, update the Vault secret to the same value.

> Free projects **pause after 7 days without traffic**. A GitHub Action
> (`keepalive.yml`, Phase 5) pings it every 3 days to prevent that.

---

## 5. Google sign-in

1. [ ] Go to <https://console.cloud.google.com> signed in as the **club Gmail**. Accept the
       terms. **Do not** start a free trial or add billing. It isn't needed.
2. [ ] Project picker (top bar) → **New project** → name `PSSCHUTP Portal` → Create →
       select it.
3. [ ] Menu → **APIs & Services → OAuth consent screen** (also called **Google Auth
       Platform**) → **Get started**:
   - App name: `PSSCHUTP Portal`; User support email: club Gmail
   - Audience: **External**
   - Contact information: club Gmail → agree → **Create**
4. [ ] **Branding**: add the authorized domains `supabase.co` and `vercel.app`. **Don't
       upload a logo.** A logo triggers Google's brand verification review.
5. [ ] **Data Access → Add or remove scopes**: tick only `openid`,
       `.../auth/userinfo.email` and `.../auth/userinfo.profile` → Update → Save. These are
       basic scopes, so Google doesn't need to review the app.
6. [ ] **Audience → Publish app** → Confirm. Status becomes **In production**. (In
       "Testing" mode only listed test users can sign in.)
7. [ ] **Clients → Create client** → Application type **Web application**, name `Supabase`:
   - Authorized JavaScript origins: `https://<app>.vercel.app` and `http://localhost:3000`
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
   - **Create** → copy the **Client ID** and **Client secret**.
8. [ ] Supabase → **Authentication → Sign In / Providers → Google** → enable → paste Client
       ID and Client secret → **Save**.
9. [ ] Store the client secret in the password vault. Put it in `.env.local` yourself;
       never paste secrets into chat.

---

## 6. Microsoft sign-in (UTP accounts)

> **Deferred (D-011).** Needs admin consent from UTP IT, so for now members sign in with
> Google only. Skip this section. If UTP IT approves later, follow it and ask a developer
> to add the **Continue with Microsoft** button.

Personal Microsoft accounts (Outlook/Hotmail) **can no longer create app registrations**
without a paid Azure directory. So the app is registered in **UTP's own directory**,
using a UTP account. There are two ways to do it:

- **Option A:** you register it yourself with your UTP account. This works if UTP lets
  students register apps (try it; it takes 2 minutes).
- **Option B:** if you see "You do not have access" / "Access denied", send UTP IT the
  email in [6e](#6e-email-to-utp-it) and ask them to register it for the club.

### 6a. Register the app (Option A)

1. [ ] Go to <https://entra.microsoft.com> and sign in with your **UTP account**.
2. [ ] **Applications → App registrations → New registration**:
   - Name: `PSSCHUTP Portal`
   - Supported account types: **Accounts in any organizational directory and personal
     Microsoft accounts** (multi-tenant + personal)
   - Redirect URI: platform **Web**, URI
     `https://<project-ref>.supabase.co/auth/v1/callback`
   - **Register**
3. [ ] On the **Overview** page copy the **Application (client) ID** and the
       **Directory (tenant) ID** (this is UTP's tenant ID, needed for the IT email).
4. [ ] **Owners → Add owners**: add a second committee member's UTP account, so the app
       isn't lost when you graduate.

### 6b. Create a client secret

1. [ ] **Certificates & secrets → Client secrets → New client secret**. Description
       `supabase`, Expires **24 months** (the maximum).
2. [ ] Copy the **Value** immediately (it's only shown once). Not the "Secret ID".
3. [ ] Write the **expiry date** in [HANDOVER.md](HANDOVER.md) → "Things that expire".
       When it expires, Microsoft sign-in stops working until a new secret is created and pasted
       into Supabase.

### 6c. Permissions and email claim

1. [ ] **API permissions**: keep only Microsoft Graph **delegated** `openid`, `email` and
       `profile` (add them with **Add a permission → Microsoft Graph → Delegated
       permissions**). If `User.Read` is listed, remove it. We only need basic sign-in.
2. [ ] **Token configuration → Add optional claim → ID** → tick `email` → Add.
3. [ ] **Manifest**: find `"optionalClaims"` and make sure the `idToken` list also contains
       an entry named `xms_edov`:

   ```json
   { "name": "xms_edov", "source": null, "essential": false, "additionalProperties": [] }
   ```

   Save. (A warning that the claim is "not recognised" can be ignored.) This lets
   Supabase confirm the email address is verified.

### 6d. Connect it to Supabase

1. [ ] Supabase → **Authentication → Sign In / Providers → Azure** → enable.
2. [ ] Paste the **Application (client) ID** and **Client secret (Value)**.
3. [ ] **Azure Tenant URL**: leave **empty**. Supabase then uses Microsoft's multi-tenant
       `common` endpoint, which accepts UTP and other accounts. → **Save**.

### 6e. Email to UTP IT

Send this from your UTP email once the app exists (fill in the brackets). If you're using
Option B, send it before registering and ask them to register the app too.

> **Subject:** Request for admin consent: PSSCHUTP Portal (student society sign-in,
> basic permissions only)
>
> Dear UTP IT Team,
>
> I am [Name], [Student ID], Tech Lead of Persatuan Seni Silat Cekak Hanafi UTP
> (PSSCHUTP). We are building a free, non-commercial members' portal for the society
> (attendance, announcements and activity points). We would like members to sign in with
> their UTP Microsoft accounts instead of creating new passwords.
>
> We kindly request **tenant-wide admin consent** for our app with **basic sign-in
> permissions only**:
>
> - Application name: PSSCHUTP Portal
> - Application (client) ID: [client ID]
> - Redirect URI: https://[project-ref].supabase.co/auth/v1/callback
> - Permissions (Microsoft Graph, delegated): `openid`, `email`, `profile`. Nothing
>   else. The app cannot read mail, files, calendars or any other Microsoft 365 data.
>
> The portal only receives each member's name and UTP email address at sign-in. Data is
> stored in a database hosted in Singapore (Supabase) and handled according to PDPA 2010,
> with consent collected on first use.
>
> [Option B only: Students cannot register applications in the UTP directory. Could you
> please register a multi-tenant app with the details above and share the client ID and
> a client secret with me, or add me as an owner?]
>
> Admin consent link:
> https://login.microsoftonline.com/[UTP tenant ID]/adminconsent?client_id=[client ID]
>
> Thank you for your help. I am happy to provide any further details.
>
> Regards,
> [Name]
> [Phone]
> Tech Lead, PSSCHUTP

Until consent is granted, UTP members may see "Need admin approval" when signing in with
Microsoft. They can use **Continue with Google** meanwhile.

---

## 7. Resend (email)

> **⚠ Free-tier limitation, decision needed before Phase 3.** Resend's free plan can only
> send to **your own address** until you verify a domain you own, and a domain costs
> money. Members sign in with Google only, so **no email is needed for
> login**. Email is only used for optional "also email this announcement" and reminders.
> Free alternatives:
>
> 1. **Gmail SMTP from the club Gmail** (free, about 500 emails/day).
> 2. Ask UTP IT for a subdomain (e.g. `psschutp.utp.edu.my`) to verify in Resend.
> 3. Skip email and rely on web push notifications only.

If you do go with Resend:

1. [ ] Sign up at <https://resend.com/signup> with the club Gmail (Free plan).
2. [ ] **API Keys → Create API key** → name `psschutp-portal`, permission **Sending
       access** → add it in Vercel as `RESEND_API_KEY`.
3. [ ] **Domains → Add domain** (only once you have a domain), then add the DNS records
       shown.

---

## 8. First Super Admin

Sign in to the portal once with **Continue with Google** (you'll land on the "awaiting
approval" page). Then in Supabase → **SQL Editor** run, with the Gmail you signed in with:

```sql
update public.profiles
set permission_level = 'super_admin', status = 'active'
where email = 'your.name@gmail.com';
```

Refresh the portal: you'll be asked to complete your profile, then you're in. From
then on, approve everyone else from **Admin → Members** in the portal. Give the
Secretary the **Setiausaha** title (Admin → Members → their name → Titles) so they
can approve members too.
