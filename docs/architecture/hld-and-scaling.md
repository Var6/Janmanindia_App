# Janman Legal Aid platform — high-level design, running cost and scaling plan

*Prepared 22 December 2026. Prices are public list prices in US dollars at the time of writing with an approximate rupee figure at ₹85 per dollar; confirm on each provider's pricing page before budgeting.*

## 1. What the system is

A single Next.js 16 application serves every role in the organisation (director, superadmin, litigation, social worker, HR, finance, administrator, community member) plus the public pages (landing, sign-in, create account, Jan Sahayak, schemes, livelihoods). It runs on Vercel, stores data in MongoDB Atlas, keeps uploaded files in Cloudflare R2, and calls Google (sign-in, calendar) and Anthropic (drafting, Hindi translation) for specific features.

| Dimension | Today |
|---|---|
| Pages | 109 |
| API routes | 106 |
| Database collections (Mongoose models) | 36, including the new append-only audit log |
| Hosting | Vercel, project `janmanindia-app`, **Hobby plan**, region `iad1` (US East), Fluid compute on, Node 24 |
| Database | MongoDB Atlas cluster `cluster0` (shared cluster; tier not visible from the app, assumed M0 free) |
| File storage | Cloudflare R2 bucket, presigned uploads, 2 GB per file cap, local-disk fallback when R2 is not configured |
| Scheduled work | One Vercel cron, `/api/case-reviews/check`, daily at 03:00 UTC |
| Production URL | `https://app.janmanindia.org`, auto-deployed from the `main` branch |

## 2. Architecture

```mermaid
flowchart LR
  subgraph Clients
    B[Browser - staff and community<br/>light and dark theme, English and Hindi]
  end
  subgraph Vercel["Vercel (iad1, Fluid compute)"]
    P[proxy.ts<br/>JWT cookie check and role gate on every non-static route]
    R[Next.js 16 App Router<br/>109 pages - server components]
    A[106 API route handlers<br/>requireSession / requireRole]
    C[Cron: case-review check, daily]
    L[lib/audit + lib/soft-delete<br/>change log, archive and restore]
  end
  subgraph Data
    M[(MongoDB Atlas cluster0<br/>36 collections)]
    F[(Cloudflare R2<br/>documents, voice notes, receipts)]
  end
  subgraph External
    G[Google OAuth and Calendar API]
    AI[Anthropic API<br/>claude-sonnet-5-5 drafting<br/>claude-haiku-4-5 translation]
    AT[Airtable sync - optional]
  end
  B --> P --> R
  B --> P --> A
  R --> M
  A --> L --> M
  A --> F
  B -- presigned PUT --> F
  A --> G
  A --> AI
  A --> AT
  C --> M
```

### 2.1 Request path

1. Every request that is not a static asset passes through `proxy.ts`. It reads the `auth_token` cookie (a JWT signed with `JWT_SECRET`), rejects anonymous access to role areas, and sends each role to its own home.
2. Pages are React server components. They read MongoDB directly through Mongoose, render HTML on the server, and stream it to the browser. Client components are used only where interaction is needed (forms, drawers, charts, the audit log table).
3. API routes do all writes. Each handler calls `requireSession()` or `requireRole(...)`, validates the body, writes with Mongoose, and, since this release, records an audit row through `recordAudit()`.
4. File uploads go browser → R2 directly through a presigned URL issued by `/api/upload/presign`; the API never proxies file bytes.

### 2.2 Data model in one paragraph

Cases are the centre: each case holds its parties, hearings, documents, assigned litigation member and social worker, embedded status history and a running `audit` array. Around cases sit projects (budget lines), activities (planned field work with bills), expenses and expense claims (approval pipelines), appointments, care plans and ICPs (social-work records), grievances and logistics tickets (internal requests), training sessions and materials, daily, monthly and EOD reports, HR records (users, attendance, assets, head lawyers, helplines), SOS alerts, Aangan child records, notifications and chat. Users are one collection with a primary `role` and optional extra `roles`.

### 2.3 Audit log and archive (new in this release)

- `AuditLog` is append-only. Mongoose middleware rejects every update and delete, so even a future bug cannot rewrite history. Each row stores the record type and id, a plain-language label (for example "JMI-2026-00012 · Sita Devi v. State"), the action (created, edited, archived, restored, deleted permanently), field-level before/after values, the actor's id, name and role, and the time.
- `softDelete` is a Mongoose plugin. Models that carry it gain `deletedAt` and `deletedBy`; every find, count, aggregate and update automatically excludes archived rows unless a query opts in with `withDeleted`. Archived rows vanish from every list and chart without touching any page.
- Rights: the creator of a record, a director or the superadmin may edit and archive it. Only directors and the superadmin may restore, read the whole log or export it as CSV. Any staff member can read the history of a single record they can already see.
- Archivable today: cases, projects, activities, schemes and livelihoods, grievances, logistics tickets, training sessions and materials, monthly reports, HR assets. Everything else that people change (expenses, claims, invoices, reports, appointments, care plans, ICPs, Aangan, SOS, head lawyers, helplines, user roles and deactivation) is logged but not archivable, either because it sits in an approval pipeline or because it occupies a unique slot (one head lawyer per district, one daily report per worker per day).

### 2.4 Security posture

- Secrets live only in Vercel environment variables: Mongo URI, JWT secret, Google client secrets, R2 keys, Anthropic key. None are exposed to the browser.
- Role checks happen twice: coarse in `proxy.ts`, exact in each handler.
- Passwords are bcrypt hashed. Google sign-in is OAuth 2 with a server-side exchange.
- The AI proxy only answers signed-in users and caps tokens per call.
- Uploads are size-capped and go straight to the R2 bucket; links are served from `R2_PUBLIC_URL_BASE`, so the bucket's own access rules decide who can open a file (see §6).

## 3. How big is the workload, really

Traffic on a case-management system is driven by staff, not by cases. A case is written a few dozen times over its life and read a few hundred times; staff generate the requests.

| Scale | Cases on file | Staff | Community accounts | Peak requests per second | Database size (data + audit) | Files in R2 |
|---|---|---|---|---|---|---|
| **A. Now** | up to 500 | up to 25 | a few hundred | under 1 | under 1 GB | 10 to 30 GB |
| **B. State programme** | up to 5,000 | up to 100 | a few thousand | 2 to 5 | 2 to 5 GB | 100 to 300 GB |
| **C. Multi-state** | up to 50,000 | up to 500 | tens of thousands | 20 to 50 | 20 to 40 GB | 1 to 3 TB |

Assumptions behind the table: a case document averages 10 to 20 KB, the audit log adds roughly 0.6 KB per write and about 30 writes per case over its life, and each case accumulates about 50 MB of scans, photos and voice notes. Adjust the file column first if the scanning habits differ; it dominates storage cost.

## 4. What it costs to run at each scale

### 4.1 Tier A — now (≤500 cases, ≤25 staff)

| Component | Option | Monthly cost | Notes |
|---|---|---|---|
| Vercel | Hobby (current) | $0 | Hobby terms allow personal, non-commercial use only. An organisation's operational system should be on Pro. One daily cron is the Hobby limit and that is all we use today. |
| Vercel | **Pro (recommended)** | $20 per member (₹1,700) | One member is enough; usage stays inside the included allowance. |
| MongoDB Atlas | M0 (assumed current) | $0 | 512 MB cap, shared CPU, **no backups**, no alerts. Fine for a pilot, not for live legal records. |
| MongoDB Atlas | **Flex (recommended)** | $8 to $30 (₹700 to ₹2,600) | Usage-priced, 5 GB, daily backup snapshots. |
| Cloudflare R2 | pay as you go | $0.30 to $0.50 | 10 GB free, then $0.015 per GB-month. No egress charge. |
| Anthropic API | drafting on Sonnet 5.5 ($2 in / $10 out per million tokens), translation on Haiku 4.5 ($1 / $5) | $5 to $15 (₹400 to ₹1,300) | About 300 drafts a month at ~3,000 tokens each; translations are cached in MongoDB after first use. |
| Google OAuth, Calendar | free quota | $0 | |
| Domain | annual | ~$1 | |
| **Total** | as it stands today | **about $5 to $15 a month** | Free tiers, no backups, non-commercial hosting terms. |
| **Total** | recommended footing | **about $35 to $70 a month (₹3,000 to ₹6,000)** | Paid hosting, backed-up database, AI. |

### 4.2 Tier B — state programme (≤5,000 cases, ≤100 staff)

| Component | Option | Monthly cost | Notes |
|---|---|---|---|
| Vercel Pro | 1 to 2 members plus usage | $40 to $80 (₹3,400 to ₹6,800) | Usage beyond the included allowance is billed per GB of bandwidth and per million function invocations; at this scale it is small. Move the function region to Mumbai (`bom1`) on Pro for lower latency. |
| MongoDB Atlas | **M10** (2 GB RAM, 10 GB storage, continuous backup) | $60 to $90 (₹5,100 to ₹7,700) | Dedicated cluster in AWS Mumbai. Point-in-time restore. |
| Cloudflare R2 | 100 to 300 GB | $2 to $5 | |
| Anthropic API | ~3,000 drafts a month | $40 to $60 (₹3,400 to ₹5,100) | Switching translation to Haiku 5.5 ($0.10 / $0.50) makes that line negligible. |
| Error monitoring | Sentry Team or similar | $0 to $26 | Free developer tier may suffice. |
| SMS or WhatsApp notifications (not built yet) | MSG91, Gupshup or Twilio | $10 to $40 | At roughly ₹0.15 to ₹0.25 per SMS. |
| **Total** | | **about $150 to $300 a month (₹13,000 to ₹26,000)** | |

### 4.3 Tier C — multi-state (≤50,000 cases, ≤500 staff)

| Component | Option | Monthly cost | Notes |
|---|---|---|---|
| Vercel Pro | 3 to 5 members plus usage | $150 to $300 (₹13,000 to ₹26,000) | Bandwidth and invocations now matter; image optimisation and caching headers pay back here. |
| MongoDB Atlas | **M30** (8 GB RAM, 40 GB storage) with backups | $400 to $500 (₹34,000 to ₹43,000) | Or M20 ($150 to $200) if the audit log is archived yearly, see §5. |
| Cloudflare R2 | 1 to 3 TB | $15 to $45 | |
| Anthropic API | ~30,000 drafts a month | $400 to $600 (₹34,000 to ₹51,000) | Prompt caching of the fixed system prompt cuts input cost by up to 90%. |
| Monitoring, uptime, log retention | Sentry Business tier or equivalent plus log drain | $80 to $150 | |
| Notifications | SMS and WhatsApp at volume | $100 to $300 | |
| Staging environment | second Vercel project plus Atlas M10 | $80 to $110 | Needed once several people ship changes. |
| **Total** | | **about $1,200 to $2,000 a month (₹1.0 to ₹1.7 lakh)** | |

Rule of thumb: hosting cost grows roughly with staff count, database cost with total cases and audit rows, storage cost with scanning habits, and AI cost with how many drafts people generate. None of these are per-case licence fees; a case that sits closed costs about ₹0.05 a month in storage.

## 5. How to scale when the time comes

Each step below is independent and can be done without downtime.

1. **Database tier (first lever).** Atlas tiers change in place with a rolling restart: M0 → Flex → M10 → M30. Indexes already cover the hot paths (`status`, `district`, assignee, `createdAt`, and `{at: -1}` plus `{entityType, entityId, at}` on the audit log). Before M30, add partial indexes with `deletedAt: null` on the largest archived collections so the soft-delete filter stays index-covered.
2. **Audit log retention.** The log grows forever by design. At Tier B, export rows older than three years to R2 as yearly CSV or JSON files and keep a TTL-free hot window in MongoDB. The CSV export already exists; a monthly cron can automate it.
3. **Region.** Database is in Atlas; compute is in Vercel `iad1`. Moving compute to `bom1` (Pro plan) and keeping Atlas in AWS Mumbai puts both in India, cutting round-trip latency per request by roughly 200 ms.
4. **Connections.** Fluid compute reuses the Mongoose connection across requests. M10 allows 1,500 concurrent connections and M30 3,000; the app will not approach either below Tier C. If it does, enable Atlas's connection pooling or add a Data API layer.
5. **Caching.** Dashboards already use counts that agree with their tiles; at Tier C, cache role dashboards for 30 to 60 seconds with Next.js `revalidate` and move heavy charts to aggregation pipelines run by the daily cron into a `stats` collection.
6. **Files.** R2 has no practical ceiling and no egress fees. At Tier C, turn on lifecycle rules that move files older than five years to R2 Infrequent Access.
7. **AI.** Add prompt caching to the drafting proxy (the system prompt is fixed per tool), batch translation misses, and move translation to Haiku 5.5. Set an organisation spend limit in the Anthropic console.
8. **Background jobs.** Vercel cron handles daily work. If near-real-time jobs appear (SMS reminders, overdue escalations), add a queue (Vercel Queues, Upstash QStash or an Atlas trigger) rather than longer-running functions.
9. **Reads from the community.** Public pages (schemes, livelihoods, Jan Sahayak) can be statically regenerated every few minutes so community traffic never touches the database.
10. **Multi-tenancy.** If another organisation wants its own instance, deploy a second Vercel project and a second Atlas database from the same code; do not share a database between organisations.

## 6. Risks to know about

| Risk | Impact | Mitigation |
|---|---|---|
| Vercel Hobby plan for an organisation's system | Account suspension under the non-commercial terms; single member; one deploy at a time | Move to Pro. |
| Atlas M0 has no backups | Accidental data loss is permanent | Flex or M10 with backups; test a restore once. |
| Single superadmin account | Lock-out or an unrecoverable mistake | Two superadmins; the new audit log records their actions. |
| No error monitoring | Failures are discovered by users | Sentry or Vercel's log drain plus an uptime check on `/login`. |
| Compute in the US, data in Atlas | Latency for field staff on slow networks | Move compute to Mumbai on Pro. |
| Personal data of survivors and litigants | Legal and ethical exposure | Data-protection notice, access reviews using the audit log, restrict the R2 bucket to signed or short-lived links, deletion policy for closed cases. |
| Dependency on one AI vendor and model ids | Features break silently when models retire (this happened with Sonnet 4.5 on 30 Nov 2026 and is fixed in this release) | Pin models in one place, watch Anthropic's deprecation notices, add a health check that calls the Models API. |
| Audit log growth | Database tier forced upward by cold rows | Yearly export to R2 (§5.2). |

## 7. What we need as of now

In priority order, for the current scale.

1. **Vercel Pro, one member** (about ₹1,700 a month). Resolves the Hobby-terms risk, allows a Mumbai function region and unlocks preview protection.
2. **MongoDB Atlas Flex or M10 with backups** (₹700 to ₹7,700 a month). Enable daily snapshots and the built-in alerts for disk and connections. Do one test restore into a scratch cluster.
3. **A second superadmin** and a written list of who holds which role, reviewed quarterly against the audit log's user rows.
4. **Error and uptime monitoring**: Sentry (free tier is enough today) plus an uptime check on `/login` and `/api/health` (to be added).
5. **Verify the AI drafting fix in production**: generate one draft from the JNA Pro event pipeline after this deploy and confirm text comes back. Set a monthly spend limit in the Anthropic console.
6. **A staging deployment** (a Vercel preview branch with its own small Atlas database) so changes can be seen with realistic data before they reach production. The local demo instance used during this redesign is the interim substitute.
7. **A notification channel** (SMS or WhatsApp provider and a sending domain for email). Hearing reminders and approval nudges are the most requested follow-ups and need one.
8. **A data retention and access policy** covering closed cases, archived records and the audit log, written down and agreed by the director.
9. **Budget**: ₹3,000 to ₹6,000 a month covers items 1, 2, 4 and the AI usage at today's volume.

## 8. Reference: environment variables in production

`MONGODB_URI`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_LOGIN_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL_BASE`, `ANTHROPIC_API_KEY`, `NEXT_PUBLIC_APP_URL`, `DEMO_EMAIL`, `DEMO_PASSWORD`. Names only; values are held in Vercel. `GOOGLE_CALENDAR_ID` and the Airtable keys exist locally but are not set in production, so calendar sync and Airtable sync are dormant there.

Related documents: `docs/ARCHITECTURE.md` (module-level architecture), `docs/TECH-STACK.md`, `docs/AI-INTEGRATION.md`, `docs/redesign/01-audit-and-plan.md`.
