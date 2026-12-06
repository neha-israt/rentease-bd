# RentEase BD

A working MVP for Bangladeshi landlords, mess managers and tenants. RentEase BD handles properties and rooms, tenant assignments, monthly utility expenses, automated bill calculation, bKash/Nagad TrxID submission, manual payment verification, notifications, reports and a tenant portal.

It is a real application — not a landing page or a static prototype. Every workflow below writes to the database and enforces ownership and role rules on the server.

---

## Contents

- [What works](#what-works)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Demo accounts](#demo-accounts)
- [Demo dataset](#demo-dataset)
- [Environment variables](#environment-variables)
- [Core workflow](#core-workflow)
- [Business rules](#business-rules)
- [Notifications](#notifications)
- [Appearance](#appearance)
- [Scheduled jobs](#scheduled-jobs)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Security notes](#security-notes)
- [Known limitations](#known-limitations)

---

## What works

**Landlord**

- Register, log in, reset password, edit profile and change password.
- Create/edit/archive properties and rooms.
- Add tenants, assign them to rooms, invite them to the portal.
- Record monthly expenses (electricity, gas, water, Wi-Fi, maid, other).
- Allocate expenses equally or with exact custom shares.
- Generate draft bills, review them, then publish.
- Previous outstanding balances carry into the next bill automatically.
- Review payment proofs: approve or reject with a reason.
- Record cash/offline payments received outside the portal, with an instant immutable receipt.
- Print or save any approved payment as a PDF receipt.
- Track paid, partially paid, pending verification and overdue bills.
- Reports with per-property collection summaries and a CSV export containing property, bill and payment-level rows with reconciliation totals.
- In-app notifications, manual reminders and configurable templates.
- Settings for due day, reminder timing, auto-generation/publishing and notification channels.

**Tenant**

- Activate an account from an invitation.
- Dashboard with current balance and recent activity.
- Full bill breakdown showing rent, each utility share and any carried-forward balance.
- Submit a bKash/Nagad/cash/bank-transfer TrxID with an optional screenshot.
- See pending, approved and rejected submissions.
- Payment history with a printable receipt for every approved payment.
- Notifications and profile/password management.
- বাংলা/English toggle for the tenant portal, saved per account and applied across bills, payments, receipts, notifications and profile. Bangla numerals, dates, BDT formatting and a self-hosted Bangla font are used throughout.

**Platform**

- Role-based access and strict landlord/tenant data isolation.
- Money stored as integer paisa; exact equal splits with deterministic remainder handling.
- Published bills cannot change; approved payments are protected by database triggers.
- Duplicate bill prevention: one bill per tenant per month.
- Server-side cron endpoints and scripts.
- Honest notification delivery status: `sent`, `not_configured` or `failed`.
- Role-specific guided tour on first login (landlord or tenant steps), replayable from the **?** button in the header.
- Light, dark and system themes, selectable from the header or Settings/Profile and saved in the browser.
- Mobile-first responsive UI with BDT amounts and Asia/Dhaka dates. The tenant portal is available in English or Bangla; landlord screens remain English.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 App Router + React 19 |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS |
| Database | SQLite via `better-sqlite3` |
| Auth | Custom cookie sessions + scrypt password hashing |
| Validation | Zod |
| Charts | Recharts |
| Email | Optional SMTP via Nodemailer |
| SMS | Optional Greenweb adapter |
| WhatsApp | Optional generic webhook adapter |
| Tests | Vitest |

SQLite was chosen because it is free, reliable and keeps the MVP self-contained. Ownership isolation is enforced in the service layer rather than relying on database row-level security.

---

## Quick start

Requirements: **Node.js 20+** and npm.

```bash
npm install
cp .env.example .env.local
```

Generate a session secret and put it in `.env.local`:

```bash
openssl rand -hex 32
```

Create the database and load the demo dataset:

```bash
npm run db:reset
```

Start the app:

```bash
npm run dev
```

Open <http://localhost:3000>. The landing page links to login; the login page also shows the demo credentials.

Useful scripts:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Start the production build |
| `npm run typecheck` | TypeScript check |
| `npm test` | Run the Vitest suite |
| `npm run db:migrate` | Create missing tables (safe) |
| `npm run db:migrate -- --reset` | Delete the database and recreate the schema |
| `npm run db:seed` | Insert/replace the demo dataset (idempotent) |
| `npm run db:reset` | Reset the database, then seed demo data |
| `npm run cron:monthly` | Generate draft bills for the current month |
| `npm run cron:monthly -- 2026-12` | Generate draft bills for a specific month |
| `npm run cron:reminders` | Send due-soon/overdue reminders and refresh statuses |

The default database is `./data/rentease.db`; uploads go to `./data/uploads`. Both are gitignored.

---

## Demo accounts

The seed script creates these accounts and prints them at the end.

**Landlord**

| Email | Password |
| --- | --- |
| `demo@rentease.bd` | `Demo1234!` |

**Tenants** (all use `Tenant1234!`)

| Tenant | Email | Room | Rent |
| --- | --- | --- | --- |
| Rahim Uddin | `rahim@example.com` | 101 | ৳5,000 |
| Karim Hossain | `karim@example.com` | 101 | ৳5,000 |
| Hasan Mahmud | `hasan@example.com` | 102 | ৳6,000 |
| Fahim Ahmed | `fahim@example.com` | 102 | ৳6,000 |
| Nabil Islam | `nabil@example.com` | 103 | ৳5,500 |

> Demo passwords are intentionally simple. Change them before exposing a deployment to the public.

---

## Demo dataset

The seed creates **Green View Student Mess** with Rooms 101–103 and the five tenants above.

- Current-month expenses: Electricity ৳4,000, Water ৳1,200, Wi-Fi ৳1,000, Maid ৳3,000.
- All utilities are split equally among the five active tenants (৳1,840 each).
- Current-month bills total **৳40,500**, including Karim's **৳3,800** carried forward from last month.
- The current month includes every important status:
  - Rahim — paid in full.
  - Nabil — partially paid (৳4,000 approved, balance outstanding).
  - Karim — pending verification (৳3,000 proof awaiting review).
  - Fahim — rejected submission (does **not** count as paid).
  - Hasan — overdue/unpaid.
- The previous month has four fully paid bills and Karim's partially paid bill (৳3,000 of ৳6,800).
- In-app notifications are seeded for both roles, with a mix of read and unread items.

Because due dates are based on the current month and the configured due day (10th), whether a bill shows as `unpaid` or `overdue` depends on today's date. This is intentional and consistent with the billing rules.

Re-running `npm run db:seed` replaces only the demo dataset. It never touches non-demo data.

---

## Environment variables

Copy `.env.example` to `.env.local` for local development. All values are optional except `APP_URL` and `SESSION_SECRET` in production.

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `APP_URL` | Production | `http://localhost:3000` | Public base URL used in invite links and emails |
| `SESSION_SECRET` | Production | — | Keys session/invite/reset token hashes; use `openssl rand -hex 32`. Rotating it signs everyone out and invalidates pending invites/resets. |
| `DATABASE_PATH` | No | `./data/rentease.db` | SQLite file path |
| `UPLOAD_DIR` | No | `./data/uploads` | Payment screenshot storage |
| `BACKUP_DIR` | No | `./data/backups` | Destination for `npm run db:backup` |
| `DEMO_MODE` | No | — | Set to `true` to show demo login shortcuts in production; read at request time. Hidden by default when `NODE_ENV=production`. |
| `CRON_SECRET` | For cron | — | Bearer secret for `/api/cron/*`; endpoints return 503 when unset |
| `SMTP_HOST` | No | — | Enables email when set with `SMTP_FROM` |
| `SMTP_PORT` | No | `587` | SMTP port |
| `SMTP_USER` | No | — | SMTP username |
| `SMTP_PASS` | No | — | SMTP password |
| `SMTP_FROM` | No | — | From address, e.g. `RentEase BD <no-reply@rentease.bd>` |
| `SMTP_SECURE` | No | `false` | `true` for implicit TLS (port 465) |
| `SMS_PROVIDER` | No | — | Currently `greenweb` |
| `GREENWEB_TOKEN` | No | — | Greenweb API token |
| `GREENWEB_SENDER_ID` | No | — | Optional sender ID |
| `WHATSAPP_WEBHOOK_URL` | No | — | Endpoint accepting `{ to, message }` |
| `WHATSAPP_TOKEN` | No | — | Optional bearer token for the webhook |

No paid service is required. Without SMTP/SMS/WhatsApp configuration, the app still works and records outbound delivery as `not_configured`.

---

## Core workflow

1. Landlord registers and creates a property.
2. Landlord adds rooms and tenants, then assigns each tenant to a room.
3. Landlord records the month's expenses.
4. Landlord generates draft bills. The billing engine snapshots rent, utility shares, previous dues and calculation notes.
5. Landlord reviews the drafts and publishes them. Tenants are notified.
6. Tenant opens the bill, sends money via bKash/Nagad, and submits the TrxID (plus optional screenshot).
7. The submission becomes **pending verification**. The bill is not marked paid.
8. Landlord checks the TrxID and approves or rejects.
9. Approval writes an immutable payment row and recalculates the bill status. Rejection requires a reason and lets the tenant resubmit.
10. Partial payments are supported until the bill is fully paid.

---

## Business rules

### Money

- All amounts are integer **paisa** (`1 BDT = 100 paisa`).
- Parsing, formatting and splitting live in `src/lib/money.ts`.
- Equal splits distribute the remainder one paisa at a time in deterministic tenant-id order, so shares always sum exactly to the expense total.
- Custom allocations must sum exactly to the expense total; otherwise the request is rejected.

### Bills

- A bill is unique per `(tenant_id, month)`.
- Generated bills start as `draft`.
- Publishing sets `published_at` and the initial status.
- Published amounts are never recalculated. Historical bills are immutable.
- Previous outstanding balances are carried into new bills at generation time.
- Expenses are locked for a property/month once any bill for that property/month is published.
- Deleting a bill is allowed only while it is a draft.

### Payments

- A submission is only accepted for a published bill owned by the logged-in tenant.
- Pending submissions reserve the amount: `available = total − paid − pending`.
- A TrxID is unique per payment method.
- Approval creates a row in the immutable `payments` table.
- Database triggers reject `UPDATE` and `DELETE` on approved payments.
- Approval cannot push a bill above its total.
- Rejection requires a reason and never changes the paid balance.
- Submitting a TrxID alone never marks a bill paid.
- Every approved payment gets a unique, sequential receipt number: `RE-<year>-<6 digits>`. The counter is allocated inside the same transaction as the payment, so concurrent approvals cannot collide.
- A landlord can record a cash/bKash/Nagad/bank payment received outside the portal. It is written straight to the immutable ledger as approved, in one transaction, with a receipt. The reference is optional; an internal `CASH-…`/`BKASH-…` reference is generated when omitted.
- Manual payments obey the same rules as approvals: the bill must be published, the amount cannot exceed `available = total − paid − pending`, the payment date cannot be in the future, and duplicate method+reference pairs are rejected.
- Receipts are visible **only** to the owning landlord and the owning tenant. Any other user gets a 404. Receipts are rendered light/print-friendly even in dark mode and include a print/save-PDF button.
- Approved payments (including receipts) cannot be edited or deleted; database triggers enforce this.

### Statuses

`draft` → `unpaid` / `overdue` → `pending_verification` → `partially_paid` → `paid`

The calculator in `src/lib/services/billing.ts` gives paid precedence, then pending verification, then partial payment, then overdue.

### Dates and timezone

- Dates are ISO `YYYY-MM-DD`; months are `YYYY-MM`.
- "Today" is calculated in **Asia/Dhaka**.
- UI dates use `DD MMM YYYY`; timestamps use `DD MMM YYYY, HH:mm`.
- Currency is displayed as `৳`.

---

## Notifications

In-app notifications are always created. Optional outbound channels are attempted only when:

1. the channel is enabled in landlord settings, **and**
2. the server has the provider configured.

Every attempt is recorded in `notification_deliveries` with an honest status:

- `sent` — the provider accepted the message.
- `not_configured` — the provider is missing; nothing was sent.
- `failed` — the provider returned an error.

Supported adapters:

- **Email** — SMTP via Nodemailer.
- **SMS** — Greenweb (`SMS_PROVIDER=greenweb` + `GREENWEB_TOKEN`).
- **WhatsApp** — any webhook accepting `{ to, message }`.

Templates for bill publication, reminders, approvals and rejections are editable in Settings.

### Gmail / Google Workspace SMTP

Google no longer supports “Less secure app access”. Use one of these:

1. **App Password (personal Gmail or Workspace where allowed)** — enable 2-Step Verification, then create an App Password under Google Account → Security → App passwords. Use the 16-character password without spaces.
2. **Google Workspace SMTP relay** — `smtp-relay.gmail.com` with the sending IP allowlisted in the Admin console (Admin console → Apps → Google Workspace → Gmail → Routing → SMTP relay service). No username/password is needed when IP allowlisting is used.
3. **OAuth2 (XOAUTH2)** — not supported by the current Nodemailer transport, which uses username/password or an unauthenticated relay.

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=you@gmail.com
SMTP_PASS=your-16-character-app-password
SMTP_FROM="RentEase BD <you@gmail.com>"
```

- Port `587` uses STARTTLS (`SMTP_SECURE=false`); port `465` uses implicit TLS and is forced secure by the code.
- `SMTP_FROM` should be the same address as `SMTP_USER`, or a verified “Send mail as” alias, or Google may reject/rewrite it.
- Restart the server after changing SMTP settings (the transport is cached).
- Test without triggering a workflow: `npm run email:test -- you@gmail.com`
- Gmail is fine for demos but has daily sending limits; use a transactional provider (Resend, Postmark, Mailgun, SES, SendGrid) for real volume, and configure SPF/DKIM/DMARC for your domain.

Common Gmail errors: `535-5.7.8 Username and Password not accepted` means an App Password is required (or 2FA is off); `534-5.7.9 Application-specific password required` means you used the normal account password.

---

## Appearance

Users can choose **Light**, **Dark** or **System** from the theme button in the header on the landlord dashboard, tenant portal, landing page and auth pages. The same choice is available as an **Appearance** card in Settings (landlord) and Profile (tenant).

- The preference is stored in `localStorage` under `rentease-theme`.
- An inline script applies it before first paint, so a dark preference never flashes light.
- **System** follows `prefers-color-scheme` and updates live when the device switches.
- Charts, form controls, tables, badges and status colours all have dark variants.

---

## Scheduled jobs

Two server-side jobs are provided. They never rely on browser timers.

### HTTP endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET/POST /api/cron/monthly-bills` | Generate drafts for every landlord with auto-generation enabled; publish if auto-publish is on. Optional `?month=YYYY-MM`. |
| `GET/POST /api/cron/reminders` | Refresh overdue statuses and send monthly, due-soon and weekly overdue reminders. |

Both require the `CRON_SECRET`:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  http://localhost:3000/api/cron/reminders
```

The `x-cron-secret` header is also accepted. If `CRON_SECRET` is unset, the endpoints return **503** instead of silently running.

The reminder job is idempotent through notification dedupe keys.

### Vercel

`vercel.json` is included:

```json
{
  "crons": [
    { "path": "/api/cron/reminders", "schedule": "0 2 * * *" },
    { "path": "/api/cron/monthly-bills", "schedule": "0 0 1 * *" }
  ]
}
```

Vercel cron schedules use UTC. These run at 08:00 and 06:00 Asia/Dhaka respectively. Set `CRON_SECRET` in the Vercel project; Vercel sends it as a Bearer token.

> See [Deployment](#deployment) for the important SQLite limitation on Vercel.

### Local cron / systemd

```cron
# Every day at 08:00 Dhaka time
0 8 * * * cd /srv/rentease-bd && npm run cron:reminders >> /var/log/rentease-reminders.log 2>&1

# First day of each month at 06:00 Dhaka time
0 6 1 * * cd /srv/rentease-bd && npm run cron:monthly >> /var/log/rentease-monthly.log 2>&1
```

---

## Testing

```bash
npm run typecheck
npm test
npm run build
```

The Vitest suite covers **68 tests** across:

- Equal splitting and paisa remainder handling.
- Rent + utility calculation.
- Previous-balance carry-forward.
- Invalid custom allocations and duplicate tenants.
- Duplicate bill prevention and move-in eligibility.
- Pending submissions not counting as paid.
- Partial payments through to fully paid.
- Pending amount reservation.
- Rejection requiring a reason and leaving the bill unpaid.
- Double-review prevention and over-total approval prevention.
- Immutable approved payments (database triggers).
- Manual cash recording, generated references and immediate receipt creation.
- Duplicate manual-reference, over-balance and cross-landlord manual-payment rejection.
- Sequential, unique receipt numbers for both digital approvals and manual payments.
- Receipt access isolation (owning landlord/tenant only; 404 for everyone else).
- Duplicate TrxID rejection.
- Onboarding completion being recorded once per user.
- Distinct room counts on the dashboard when one room has multiple tenants.
- Tenant deactivation closing the active assignment, and reactivation starting a new one.
- Cross-landlord tenant updates being blocked.
- Tenant bill isolation and cross-tenant submission blocking.
- Landlord property/bill isolation and cross-landlord review blocking.
- Schema version stamping and the persistent rate-limit table.
- Rate-limit window reset and per-key buckets.
- Production fail-closed behavior for a missing/weak `SESSION_SECRET`.
- Cron secret acceptance/rejection (Bearer and header).
- Upload filename validation (path traversal, extension allow-list).
- Payment-level CSV rows, receipt/TrxID fields, month and property filtering, and reconciliation totals.
- CSV escaping and spreadsheet formula-injection protection.
- EN/BN dictionary parity, Bangla digits, BDT/date/month formatting and API message translation.
- Render-time Bangla bill-item labels/calculation notes from the immutable snapshot, and localized notification text from structured metadata (with legacy fallbacks).

Run the critical flow manually as well:

1. Log in as `demo@rentease.bd`.
2. Open **Monthly Bills** and inspect the five current-month bills.
3. Open **Payments** and approve/reject Karim's pending proof.
4. Open an approved payment's receipt from the ledger and use **Print / Save PDF**.
5. On a published bill with a balance, use **Record payment received** (cash) and open the generated receipt.
6. Log in as `rahim@example.com` and open **My Bills** to see the breakdown and receipt links. Try opening another tenant's receipt URL; it returns 404.
7. In the tenant header, switch the language to **বাংলা** and confirm the dashboard, bills, payment form, receipt and profile render in Bangla with Bangla numerals; reload to confirm the choice persists.
8. Log in as `fahim@example.com` to see the rejected submission and resubmit.
9. Check notifications for both roles.
10. On **Reports**, download the CSV and confirm it ends with payment-level rows and reconciliation totals.

---

## Project structure

```text
src/
  app/
    (auth)/                 login, register, forgot/reset password, invite
    dashboard/              landlord pages
    portal/                 tenant pages
    receipts/[id]/          printable receipt (landlord or tenant owner)
    api/onboarding/         mark the guided tour as completed
    api/                    auth, properties, rooms, tenants, expenses, bills,
                            payments, notifications, settings, reports, cron, uploads
  components/               UI, forms, charts, dialogs, navigation
    onboarding/             spotlight tour and role-specific steps
  lib/
    billing/engine.ts       pure bill calculator
    db/                     connection, migrations and full schema
    services/               auth, properties, tenants, expenses, billing,
                            payments, reminders, notifications, activity
    queries/                dashboard, bills, tenant portal, receipts, reports,
                            notifications
    receipts.ts             receipt-number allocation (transactional counter)
    auth/                   sessions, password hashing, API guards
    money.ts                paisa parsing/formatting/splitting
    dates.ts                Dhaka dates and month helpers
    i18n.ts                 EN/BN dictionary, Bangla digits, locale formatters
    validation.ts           Zod schemas
scripts/
  migrate.ts                create/reset schema
  seed.ts                   idempotent demo data
  run-cron.ts               local scheduled job runner
tests/
  billing.test.ts
  payments.test.ts
  isolation.test.ts
  reports.test.ts
  i18n.test.ts
  localization.test.ts
  helpers.ts
```

---

## Deployment

### Recommended: a persistent Node host

Use a VPS, Render, Fly.io, Railway or similar with a persistent volume. This matches the MVP's SQLite design.

1. Provision a volume and mount it at a stable path, for example `/var/lib/rentease`.
2. Set environment variables:
   - `APP_URL=https://your-domain.example`
   - `SESSION_SECRET=<long random value>`
   - `DATABASE_PATH=/var/lib/rentease/rentease.db`
   - `UPLOAD_DIR=/var/lib/rentease/uploads`
   - `CRON_SECRET=<long random value>`
   - Optional SMTP/SMS/WhatsApp values.
3. Install and build:

   ```bash
   npm ci
   npm run build
   ```

4. Create the schema on first deploy:

   ```bash
   npm run db:migrate
   ```

   Use `npm run db:reset` only when you intentionally want demo data and an empty database.

5. Start:

   ```bash
   npm start
   ```

6. Put HTTPS in front of the app. Session cookies become `Secure` automatically when `NODE_ENV=production`.
7. Configure the cron jobs (HTTP endpoints or the local scripts).
8. Back up the SQLite file and `UPLOAD_DIR` regularly. A simple approach is a nightly copy of the database plus the uploads directory.

### Vercel

`vercel.json` is included for cron wiring, but **this MVP is not production-ready on Vercel as-is**:

- Vercel's filesystem is ephemeral and not writable for persistent SQLite data.
- `better-sqlite3` needs a native binary and a persistent disk.
- Local payment screenshots also need persistent object storage.

To deploy on Vercel you would replace the SQLite layer with a hosted database (for example Postgres or Turso) and move uploads to S3/R2/Vercel Blob. The service/query boundaries make that swap possible without rewriting the UI.

### Health and operations

- Logs: API errors are logged with an `[api]` prefix; cron jobs return JSON summaries.
- Backups: `npm run db:backup` uses SQLite's online backup API and writes a consistent snapshot to `data/backups/` while the app is running. Add `--keep=14` to prune older snapshots. Back up `UPLOAD_DIR` separately.
- Restore: stop the app, replace `DATABASE_PATH` with the backup file, remove stale `-wal`/`-shm` files, restart, then run `PRAGMA integrity_check`. Restore uploads alongside the database so screenshots keep matching their submissions.
- Migrations: the schema is idempotent (`CREATE TABLE IF NOT EXISTS`) and applied automatically on connection; `user_version` records the schema revision. Migration **v2** adds `payments.receipt_no`, a unique partial index, the `counters` table and backfills receipt numbers for existing approved payments. It temporarily drops the update-immutability trigger inside a transaction so the backfill can run, then recreates it. Migration **v3** adds `users.onboarding_completed_at`; existing users start unset so they see the guided tour once, and completion is stored server-side. Migration **v4** adds `users.locale` (`'en'` or `'bn'`), which stores the tenant's portal language per account so the correct language renders on any device. Always take `npm run db:backup` first. Add future migrations to `migrate()` in `src/lib/db/index.ts`.
- Demo data: `npm run db:seed` is safe to re-run and only replaces the demo dataset. It refuses to run when `NODE_ENV=production` unless you pass `-- --force`.

---

## Security notes

- Passwords are hashed with scrypt and a per-user salt.
- Session tokens are random, hashed in the database, stored in an `httpOnly`, `SameSite=Lax` cookie and expire after 30 days.
- `SESSION_SECRET` is **required in production** (32+ characters). Startup fails if it is missing or weak; rotating it signs everyone out and invalidates pending invites/resets.
- Rate limits are stored in SQLite, so they survive restarts and are shared by processes using the same database file:
  - login: 10 per 15 minutes per IP + email
  - registration: 5 per hour per IP
  - forgot/reset password: 5 and 10 per 15 minutes
  - payment submission: 20 per hour per tenant
  - payment review: 200 per 15 minutes per landlord
  - invitations, profile changes, report exports and screenshot reads are limited too
- Mutating API requests check the request origin and `Sec-Fetch-Site`.
- Cron endpoints require `Authorization: Bearer $CRON_SECRET` (or `x-cron-secret`) and compare it in constant time. They return 503 when the secret is unset.
- Security headers are set globally: CSP, `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, Permissions Policy, COOP/CORP, DNS prefetch off, and HSTS in production.
- Every landlord query is scoped by `landlord_id`; every tenant query is scoped by the tenant's user id.
- Payment screenshots are stored outside the public folder and served through an authenticated, ownership-checked route with `nosniff`, `DENY`, CORP and a restrictive CSP.
- File uploads are limited to JPG/PNG/WebP (magic-byte checked) and 5 MB, with random UUID filenames and path-traversal protection.
- Approved payments are immutable at the database level.
- Demo login shortcuts are hidden in production builds unless `DEMO_MODE=true`. Do not expose demo accounts or passwords in a public deployment.

### Operational requirements

- Run behind HTTPS. Cookies use `Secure` in production and HSTS is sent, but TLS must terminate in front of the app.
- Run behind a trusted reverse proxy that overwrites `X-Forwarded-For` / `X-Real-IP`; do not expose the Node port directly. Rate-limit keys and audit logs trust those headers.
- The CSP allows inline scripts because Next.js and the theme bootstrap emit them. Move to a nonce-based CSP via middleware if you need stricter script-src.
- Restrict filesystem permissions on `DATABASE_PATH`, `BACKUP_DIR` and `UPLOAD_DIR` to the application user.

---

## Known limitations

- SQLite is single-node; there is no built-in replication or multi-writer support.
- The rate limiter is shared through SQLite but is still single-node. A multi-instance deployment must move it to Redis.
- Payment verification is manual by design. There is no automatic bKash/Nagad TrxID verification API, and no fake integration is presented.
- SMS/WhatsApp/email require your own provider credentials. Unconfigured channels are recorded as `not_configured`, never as sent.
- No two-factor authentication yet. Landlord accounts protect financial approval, so add TOTP before a high-value public launch.
- The SQLite file is not encrypted at rest. Use full-disk/volume encryption or a managed encrypted volume.
- CSV export now includes payment-level rows and reconciliation totals, but it is still a practical export rather than an accounting-grade ledger.
- The tenant portal is localized in English and Bangla; landlord screens and stored notification text remain English.
- No tenant self-registration without a landlord invitation.

---

Built as a complete MVP for the RentEase BD brief: real workflows, real persistence, exact money handling, honest notifications and server-side scheduling.
