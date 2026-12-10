# Janman Legal Aid — UI/UX Redesign: Audit & Implementation Plan

**Branch:** `redesign/unified-ui` · **Status:** FOR OWNER REVIEW — nothing has been implemented. All three adversarial critiques are applied (§10).
**Date:** 2026-12-10 · **Basis:** 15 area audits (full-file reads, evidence-backed), one synthesis, three adversarial critiques, plus independent first-hand verification of every high-impact claim.

---

## 0. Guardrails (binding for the whole programme)

1. **UI/UX only.** Existing APIs, database, auth, permissions, routing, integrations and business workflows are preserved exactly.
2. **No data activity of any kind.** No seeding, insert, update, delete, migration or reset — production *or* local. No change to `.env*` / `MONGODB_URI`. No mock data in application code: every widget reads real data through existing endpoints/models.
3. **Two sections, two rules.** **Section A (UI-only)** is executed after this plan is approved. **Section B (approval-required)** — anything touching API behaviour, data queries/flows, permissions, proxy/routing config or product semantics — is executed **only item-by-item on an explicit yes**.
4. **No deployment** to `main`/production without explicit authorisation. All work lands on `redesign/unified-ui`.
5. **Verification** is `tsc --noEmit` + `npm run build` per module, plus read-only screenshots on the isolated local copy (existing data, nothing added) once approved.

## 1. Method and corpus

- 15 parallel area audits → synthesis → 3 adversarial critiques (functionality-preservation, coverage, pragmatism). Each audit carried a *keep-list* of functionality that must survive.
- Corpus: **107 pages, 104 components, 491 findings (126 high · 270 medium · 95 low), 209 duplications, 388 preservation items.**
- Everything in §3 was re-verified by me directly in the code before it entered this document.

## 2. What the product is

Janman Legal Aid is the operating platform of Janman People's Foundation (Bihar legal-aid NGO): Next.js 16 App Router, MongoDB/Mongoose, Tailwind v4, one JWT session, one `AppShell`, eight roles.

| Role | Who | Core job in the code |
|---|---|---|
| community | beneficiaries / victims (phone-first, Hindi-first) | register, get verified, track cases, Speak to Us (voice), SOS, appointments, schemes |
| socialworker | field case managers | verify IDs, file cases, care plans, voice inbox, SOS tier, PLV requests, weekly report, Aangan |
| litigation | lawyers (Patna HC, district courts) | caseload, hearings, case workflow, Legal Suite AI, EOD work-log & invoice |
| director | oversight and approvals | all cases, assign lawyers, hearings, calendar, expense/invoice approvals, users, projects |
| hr | staff lifecycle, money verification | onboarding/offboarding, attendance, invoices, expense verification, grievances, helplines |
| finance | last stage of the money pipeline | pay approved expenses/claims, fund health, payroll estimate |
| administrator | operations | tickets, task assignment, team calendar, offices |
| superadmin | platform owner | KPIs, users, projects, enters every workspace |

Core workflows: intake → verification → case lifecycle (one shared 3,321-line `CaseDetailPage`) → assignment → hearings; staff ops (activities, appointments, chat, tickets, grievances, training, policies); money (`Expense` pipeline `submitted → hr_verified → director_approved → paid`, `ExpenseClaim` applications, EOD invoices, projects/funds); reporting (Report hub: daily note, weekly SW report, monthly PDF, field templates, expense report); HR lifecycle; AI/programme tools.

## 3. Verified first-hand (not taken on an agent's word)

| Finding | Evidence |
|---|---|
| Only 12 UI primitives; no Button, Badge, Card, Modal, Tabs, Table, EmptyState | `components/ui/` |
| 2,189 inline `style={{…}}` blocks | grep |
| **154 Tailwind v4 variable references missing `--`** (classes silently emit no CSS) on exactly **5 pages** | community Appointments (32) & RTPS (13); SW Media Scanning (19) & Queries (18); finance Salaries (19) |
| No mobile shell: sidebar is `w-56`/`w-[68px]`, no breakpoint, drawer or hamburger | `SidebarNav.tsx:357` |
| Native dialogs: `alert()` ×37, `confirm()` ×16, `prompt()` ×3; `useToast` in 3 files; zero `role="dialog"` | grep |
| Zero `error.tsx`, no `global-error.tsx`; `loading.tsx` on 17 segments | find |
| 4 pages set a tab title; 58 hand-roll an `<h1>` vs 7 using `PageHeader` | grep |
| `globals.css` element rules are unlayered → beat Tailwind v4 utilities regardless of specificity | `app/globals.css` |
| Theme mismatch: `:root` is light, `ThemeProvider` boots to `"dark"`, no pre-hydration script | `ThemeProvider.tsx` |
| `ToastProvider`, `TopBar` role palette use hard-coded hex | files |
| `/account-deletion` unreachable anonymously — `proxy.ts` whitelists only `/privacy`, `/terms` | `proxy.ts:45-46` |
| Phone login impossible from UI — `type="email"` while `/api/auth/login` handles phone | `LoginForm.tsx:134` |
| `lib/jna-sourced/demo-data.ts` ships **3 phone numbers + 1 personal email** and fictional case fixtures in the client bundle | redacted grep |

## 4. Why it feels like several products — systemic root causes (ranked)

1. **No mobile shell (critical).** Permanent 224/68 px sidebar, `flex h-screen overflow-hidden` shell, no hamburger; TopBar's right cluster is wider than the ~150 px left for content on a 390 px phone. 5-track grids and 900–1200 px report tables inside `overflow-hidden` clip the most important numbers; `100vh` hides composers behind the iOS toolbar.
2. **No primitive vocabulary (critical).** 507 buttons in 14 recipes, 431 raw inputs, 231 hand-rolled cards, 43 per-file status colour maps, 13 tab strips, 9 local `Field()` copies, ~25 empty-state recipes.
3. **Embedded mini-apps with their own design systems (critical).** EventPipeline (+ verbatim copy), JanSahayakPro (480 px phone frame, injected *global* CSS reset, viewport-fixed bar), LegalSuite (second sidebar), AanganApp (bg-white/stone), plus 18 files on raw Tailwind palette classes — all break dark mode.
4. **Theme/cascade defects (high).** Unlayered globals beat utilities; 154 dead classes; undefined `--shadow-md` (8 refs); dark default + no pre-hydration script; a second unused ThemeProvider.
5. **IA without ownership (high).** Flat alphabetised sidebars of 17–23 items ("Grievance" beside "Grievances"); two `<h1>`s per page that disagree; untranslated slug breadcrumbs; wrong active states; `ROLE_HOME` copied 4–6× and drifted.
6. **Dead, unreachable, mis-gated routes (high).** Community "Campaigns" bounces; litigation "View all" → 404; `/litigation/invoices`, `/socialworker/reports`, `/community/file-case` unlinked; `/account-deletion` gated; director whitelisted inside pages but redirected by layouts.
7. **Dashboards hide the work and show wrong numbers (high).** Title is the 4th–5th block; KPIs from `limit(15)`/`limit(8)` queries; SW/HR counters only ever written as 0; director sees none of his approvals; primary CTAs `hidden sm:inline-flex`.
8. **Primary actions on the wrong transport/semantics (high).** SW ID-verify and appointment-approve post HTML forms to JSON handlers; HR dashboard uses legacy routes; ExpenseReport Reject can never succeed; ticket reason stored in the wrong field; SOS reads `plvStatus` at the wrong path; anonymous register uploads 401; phone login blocked.
9. **Native-dialog feedback, no error boundaries (high).**
10. **Duplicated domain concepts (medium).** Three "Daily Report" systems; two care-plan models; two HC trackers and two HC document taxonomies on one page; court identity editable in three places; Expense vs ExpenseClaim with near-identical labels.
11. **Uneven i18n (medium)** for a Hindi-first audience; 9–11 px uppercase micro-labels illegible in Devanagari.
12. **Prototype/demo material in production navigation (medium).** JNA Pro (localStorage nothing writes, persona switcher, PII fixtures), Legal Suite demo tracker, Event Pipeline stub buttons.

## 5. Target UX architecture

### 5.1 Principles
1. **Grouped, explicit sidebar.** `NavItem` gains `section`, `match?`, `exact?`; the alphabetical sort is removed; section labels render; a pinned primary action sits under the brand row (New Case for staff, Get Help for community).
2. **One title owner — `PageHeader`.** TopBar renders **no `<h1>`**; it shows translated, clickable Breadcrumbs (explicit `items` passed by the page) plus the mobile hamburger. *(Critique correction: the synthesis proposed a client "PageTitle store" fed from pages; dropped — it would flash on every navigation and adds cross-tree state for a 10-line fix.)*
3. **Responsive shell.** `<lg`: off-canvas Drawer from a hamburger; `lg+`: the full rail with the existing user collapse toggle (`sb_collapsed`) preserved — two modes, not three. Community gets a 5-item bottom tab bar on `<lg` (Home · My Cases · Help · Schemes · Profile). TopBar on mobile: `[menu] [title] [bell] [avatar]`. Body scrolls; `h-dvh`.
4. **Avatar menu** (Dropdown, available collapsed and on mobile): Profile · Language EN/हिं · Theme · Switch role · Sign out. `ThemeToggle` is folded into it (file retired in cleanup only after the menu is live in every shell state).
5. **Single sources of truth.** `ROLE_HOME`, `STAFF_ROLES`, `ROLE_LABELS` move to a dependency-free `lib/roles.ts`, consumed by `lib/nav.ts`, `/dashboard`, `/pending` and the `app/*/layout.tsx` STAFF arrays. *(Consuming it from `proxy.ts` and the auth routes is Section B-E — those files are routing/auth config.)*
6. **Community verification gate exemption** for Speak to Us / SOS / Chat is a **product decision (Section B-F)**; if approved, it is implemented as a client `CommunityGate` wrapper using `usePathname` with an `exempt` list — no `proxy.ts` change.

### 5.2 Sidebar per role (sections → items)
- **community**: Home · My Cases (case-tracker + appointments tabs) · Help & Support (SOS first, Speak to Us, Chat) · Schemes & Rights (`/schemes` with Schemes · Livelihood · Guides tabs; RTPS static content moves into code) · Training · Raise a Concern. **Remove "Campaigns"** (dead link).
- **socialworker**: Overview · *Work*: Cases, New Case, Verifications (new page hosting one `VerificationQueue`), Voice Messages, SOS Queue, Appointments, Care Plans, PLV Requests · *Field*: Aangan, Media Scanning, Activities · *Reports* · *Money*: Expenditure · *Resources*: Schemes, Livelihood · *Org*: Chat, Training, Policies, Raise a Concern. **"Queries" is kept (restyled) until the Appointments hub gains the SW approval bucket — see B-2.**
- **litigation**: Overview · *Cases*: Cases, New Case (renders `CreateLitigationCaseForm`), Hearings (new, over existing `/api/cases/hearings`), Appointments, SOS Alerts · *Tools*: Legal Tools · *Reports* · *Approvals* (shown only when `HeadLawyer.find({user})` is non-empty — owned by the shell module, fed by a server prop): Invoices to Approve · *Money*: Expenditure · *Org*.
- **director**: Overview · *Cases*: All Cases, Assign Lawyers, Hearings, Team Calendar · *Approvals*: Expense Approvals, Invoice Approvals, Grievance Inbox, Weekly Report Review *(served by a `/reports/weekly/review` wrapper under the all-staff `/reports` layout — UI-only; the existing dead hub card is fixed the same way. Direct `/hr/daily-reports` access for directors stays B-5)* · *People*: Users, Head Lawyers · *Money*: Projects & Funds, Expenditure, Expense Report · *Tools*: Legal AI Tools (renamed JNA Pro), Event Planner · *Org*.
- **hr**: Overview · *People*: Onboarding, Offboarding, Attendance, Grievance Inbox · *Money*: Invoices, Expense Verification, Expenditure · *Reports* (incl. Weekly Report Review) · *Setup*: District Helplines · *Org*.
- **finance**: Overview · *Payments*: Payments (new `/finance/payments`: Expenses to pay · Claims to pay · Paid ledger — existing PATCH actions), Spend by Project, Payroll Estimate · *Org*. *(Critique correction: no "Projects & Funds" link — both candidate routes redirect finance; a finance-local read-only page over `GET /api/projects` can be added later.)*
- **administrator**: Overview · *Operations*: Ticket Inbox, Assign Tasks, Team Calendar, Offices, Logistics · *Money*: My Expenses, Expenditure · *Org*.
- **superadmin**: Overview · *Platform*: Users, Projects & Funds, All Cases, Team Calendar · *Workspaces* (collapsible) · *Org*.

Shared rules: "Grievance" (submit) → **Raise a Concern**; inboxes → **Grievance Inbox**. Report pages outside `/reports` get a Reports sub-nav. Report names become distinct: **Daily Note · Weekly Case Report · Monthly Report · Work Log & Invoice · Field Reports · Expense Report**.

### 5.3 Page archetypes (fixed structures)
1. **Dashboard** — PageHeader with always-visible CTA → "Awaiting you" StatGrid (each tile links to its queue) → ActivityAssignmentBanner only when non-empty → two columns on lg: work queues as Section cards (≤5 rows + View all) | rail: TodoWidget, QueriesBox (compact), FundsOverview where relevant → quick actions last.
2. **Queue / List** — PageHeader (count, actions) → FilterBar (search, selects, segmented status Tabs, URL-synced `?status=`) → DataList (table at md+, stacked cards below) → EmptyState / Alert / Skeleton → Pagination.
3. **Record detail (tabbed)** — Breadcrumbs → header Card (identity, wrapping chips, status) → Tabs (`?tab=`) → Sections → rail (lg) or stacked (<lg) → danger zone last.
4. **Form / Wizard** — PageHeader → numbered FormSections (1-col <sm, 2-col sm+) → inline errors + scroll-to-first → sticky FormActions → toast + navigate to the record.
5. **Hub** — HubCards with live counts (existing endpoints) grouped by section; sub-pages carry a Tabs sub-nav back.
6. **Profile / Settings** — Photo & identity · Language · Appearance · Contact · Security · role block · Account (one edit to `ProfilePage` covers all 8 role wrappers).

### 5.4 Key journeys (current → proposed)
- **Community gets help:** English-only landing → explainer wall before the form → silent upload failures → gate locks help. ⇒ public EN/हिं toggle → form-first register → clear next steps → bottom tab bar. *(Gate exemption and anonymous uploads: Section B.)*
- **SW verifies an ID:** scroll past zero-KPIs → HTML form → raw 500. ⇒ "Verifications (N)" card → queue with ID thumbnail + voice intro → *correct JSON PATCH (B-2)* → ReasonDialog → toast.
- **Staff files a case:** wrong form for lawyers, no feedback. ⇒ pinned New Case → role variant as Stepper → toast → push to the case.
- **Lawyer's week:** inverted dashboard, dead "View all". ⇒ Today/This-week strip with inline Confirm/Decline (existing PATCH actions) → dedicated Hearings page; the Google Calendar embed is **kept** (collapsed by default) because it also shows synced appointments and activities.
- **Director assigns:** 2,000-item `<select>`, clipped popover. ⇒ "Unassigned (N)" → filtered responsive list → portal-rendered AdvocatePicker → toast.
- **Expense chain:** two filing systems, five label variants, broken Reject. ⇒ one StatusBadge map, per-role "Awaiting you", RejectWithReason everywhere *(B-2 for the reject payload)*, `/finance/payments`.
- **Anyone on a phone:** 150 px column, hidden CTAs. ⇒ Drawer/tab bar, 56 px TopBar, bottom-sheet popovers, `h-dvh`, visible actions, 16 px inputs.

## 6. Design system (built on the existing tokens)

**Tokens — keep every variable in `app/globals.css` (both themes).** Add `--shadow-md: var(--shadow)`; a neutral status tone; control heights (2 / 2.5 / 3 rem; 44 px targets on `<lg`). **Radius: do *not* redefine Tailwind's `--radius-*` namespace** *(critique correction — it would silently resize every existing `rounded-*`)*; instead document the mapping (rounded-lg controls/badges, rounded-xl inputs/buttons, rounded-2xl cards, full pills) and, if tokens are wanted, namespace them (`--radius-control`, `--radius-card`) consumed only by new primitives.
**Consolidate:** role colours only in `lib/role-colors.ts`; status tones only in `lib/status-tones.ts` (`neutral|accent|info|success|warning|error` + per-domain label maps generated from a grep of the 43 existing maps).
**Cascade:** element defaults into `@layer base`; recipes (`.glass .page-hero .btn-gradient .card-lift [data-tip] .skeleton .rt-content`) into `@layer components`; Fraunces only via `.font-display`; h1–h4 Manrope 650.
**Type scale:** root 16 px `<lg`, 17 px `lg+`; display 1.75–2 rem · h2 1.125 · h3 1 · body 0.9375/1 · caption 0.75 minimum (`text-[9–11px]` banned by a lint gate). Devanagari never uppercase.
**Spacing/shadow:** page `space-y-6`; card `p-5` (`p-4` <sm); shadow-sm cards, shadow-lg popovers, shadow-accent on one primary CTA per page. Glass only in the shell and community hero; the aurora/grid ambient background and cursor-spotlight cards are removed (brief: no decorative glassmorphism).
**Icons:** `lucide-react` (already a dependency) imported directly where used; a string-keyed registry only where icons are data (`lib/nav.ts`). Emoji only in community cards.
**Motion/viewport:** `h-dvh`; hover styles under `@media (hover: hover)`; reduced-motion respected.

**Primitives** (extend the 12 existing; add the missing — landed in two batches, see §9):
| Primitive | API (summary) | Absorbs |
|---|---|---|
| Button | variant primary/secondary/outline/ghost/danger/dangerSoft/link · size sm/md/lg · loading · href | 507 buttons, 128 accent inline styles, `.btn-gradient`, mini-app `Btn`s |
| IconButton | icon, required label, size, badge | shell controls, chat glyphs, chevrons, × |
| Card / CardHeader | variant default/inset/hero · interactive · header with count + action | 231 cards, local Card/Section copies |
| Badge / StatusBadge | tone from `lib/status-tones` · `domain`+`value` helper | 43 status maps, palette pills, role badges |
| Field + Input/Select/Textarea (extend) | size, invalid, slots, 16 px on mobile | 431 raw inputs, 9 local Field copies |
| FormSection / FormActions | numbered sections, sticky bar | litigation form numbering, report sections |
| Tabs | segmented/underline · Link or state · `?tab=` · ARIA | 13+ strips incl. SectionTabs, CaseDetailPage |
| Dropdown / Menu | portal, fixed anchor, sheet on <sm, ARIA | bell, role switcher, AdvocatePicker, kebabs |
| Dialog + useConfirm / useReason | focus trap; promise hooks | 16 confirm, 3 prompt, ad-hoc modals, inline reason forms |
| Drawer / Sheet | left/right/bottom | mobile nav, desktop create flows, mobile filters |
| DataList | columns with `hideBelow`, card renderer <md | DirectorCasesTable, finance grids, users, attendance, 8 `<table>`s |
| FilterBar | search/selects/segments/sort, URL sync | all list filter rows |
| Pagination / LoadMore | client slicing first | unbounded lists |
| EmptyState | icon, title, description, action | 107 bare "No …" + ~25 emoji cards |
| Alert | error/warning/info/success, action; used by `error.tsx` | 146 error-bg variants, NoDBBanner |
| LoadingState (extend Skeleton) | shape-specific skeletons, Spinner | 17 identical `loading.tsx`, 4 spinners |
| PageHeader (evolve) + Breadcrumbs | single h1 owner; hero/plain; explicit crumb items | 63 h1 blocks, slug breadcrumb, "←" links |
| Section / CollapsibleSection (a11y) | h2 header, action, collapsible | dashboard section headers |
| StatCard (extend) + StatGrid | tone, hint, loading, compact; responsive grid | 9 bespoke KPI tiles |
| Avatar | initials fallback, role ring | 6 initials recipes, `AvatarUpload` host |
| Toast (extend) | kinds, 5 s, pause, action, mobile position; tokens not hex | 37 `alert()` |
| Stepper | horizontal/vertical, statuses | pipeline rail, long forms |

## 7. Section A — UI-ONLY changes (executed after plan approval, in this order)

> Rule applied to every item: no API contract, data query, permission, proxy/route config or stored-data semantics changes. Where the synthesis had placed such an item inside a UI module, it has been moved to Section B and is cross-referenced.

**M0 — Pre-flight visible-bug batch (day one).**
1. **Fix the 154 invalid variable classes** on the 5 pages (`finance/salaries`, `community/appointments`, `community/rtps`, `socialworker/queries`, `socialworker/media-scanning`) — mechanical `-(token)` → `-(--token)`.
2. Define `--shadow-md`; litigation dashboard "View all" → `/appointments`; remove community "Campaigns"; `FundsOverview` skeleton instead of `null`; `TicketList` honours `?status=`.
3. Create `lib/roles.ts` (`ROLE_HOME`, `STAFF_ROLES`, `ROLE_LABELS`) and import it from `lib/nav.ts`, `/dashboard`, `/pending` and the `app/*/layout.tsx` STAFF arrays — pure de-duplication, identical values. *(`proxy.ts` and auth routes: B-E.)*

**M1 — Design foundation.** `globals.css` layering; namespaced radius tokens; type scale + font-size media query; `.font-display`; hover/motion guards; pre-hydration theme script; ThemeProvider default `system`; `lib/status-tones.ts`, `lib/role-colors.ts`; token pass over `BentoCard`/`Spotlight`/`AnimatedShinyText`/`ToastProvider` (hex → tokens). Additive only — deletions happen in M15.

**M2a — Core primitives** (landed together with M3 as first consumer): Button, IconButton, Card, Badge/StatusBadge, Field extensions, Tabs, EmptyState, Alert, Dialog + useConfirm/useReason, Drawer, LoadingState shapes, Toast extension, Section.
**M2b — List/form primitives** (landed with their first consumer modules): DataList, FilterBar, Pagination, FormSection/FormActions, Dropdown, Stepper, Avatar, StatGrid, Breadcrumbs (explicit items only).

**M3 — Shell.** `AppShell` (body scroll, `h-dvh`, Drawer `<lg`, community `MobileTabBar`); `SidebarNav` (sections, lucide icon map, `match/exact` + `aria-current`, avatar Dropdown with Profile/Language/Theme/Switch role/Sign out in all states, conditional litigation "Invoices to Approve" fed by a server prop); `TopBar` (hamburger, Breadcrumbs, **no h1**, `ROLE_LABELS` badge, Dropdown-based bell and switcher); `NotificationBell` restyle **keeping mark-all-read-on-open**; `lib/nav.ts` sections/renames; `LanguageProvider.setLang` + `router.refresh()`; `app/error.tsx`, `app/global-error.tsx`, session-aware `not-found`; shape-specific `loading.tsx` for `/reports/*`, `/expenditure`, `/schemes`, `/livelihood`, `/cases/new` (remove the two redirect-stub loaders); `VerificationGate` on primitives. **Acceptance criterion:** every in-shell `h-screen/min-h-screen/100vh` consumer (SidebarNav, ChatApp, LegalSuite, AanganApp, JanSahayakPro, EventPipeline) adapts to the body-scroll contract.
*Preserve:* gating order (login → pending → allow → gate), unread badge + chime, avatar refetch, RoleSwitcher POST, `sb_collapsed`, profile link, logout.

**M4 — Role dashboards (all eight).** Title first; "Awaiting you" StatGrid and queues **reading existing endpoints/models read-only** (no change to any existing KPI's computation — those corrections are B-3); role-specific widgets per §5.3 (community: SOS first, pending-verification banner, **QueriesBox community variant kept (compact)** — the one-tap line to the social worker; SW: Verifications, SOS queue **including stage `plv` alerts** (same filter literal inlined on the dashboard, no route edit) until B-4 fixes the path, voice messages, overdue activities; litigation: hearings strip with existing confirm/decline actions, Google Calendar embed kept collapsed; director: approvals/grievances/unassigned/sign-ups/hearings; HR: queues via `HrInvoiceQueue`, incomplete docs; finance: pay queues + claims-to-pay, fund KPIs read totals from the existing `GET /api/projects` (no formula duplication); administrator/superadmin: links honoured, orphan tile fixed). Shared widgets (`QueriesBox`, `TodoWidget`, `ActivityAssignmentBanner`, `FundsOverview`) gain compact props once (M4 owns them). CTAs visible on mobile.

**M5 — Case module.** `CaseDetailPage` Overview/Workflow/Records split, `?tab=`, wrapping header, single court-identity display, `ProjectPhaseCard` once, one HC stage tracker primary (*canonical choice: owner decision D-3*); **status/dispose rule:** choosing "Disposal" always opens the reason dialog and sends `{disposeCase:{reason}}` — never a plain status PATCH (preserves `disposedAt`/`disposalReason`/calendar cleanup); the social-worker profile link is hidden for roles the SW layout rejects; *hiding Review/Finance/Cheatcodes/Chat from community read-only is D-5, a permission decision, not cleanup*; `CaseWorkflowGraph` tokens + responsive; `CaseCheatcodes` (its two `confirm()` → `useConfirm`), `CaseChatPanel`, `CaseAuditLog` (tones); `CreateCaseForm` (Field, i18n, toast + push), `CreateLitigationCaseForm` (Stepper, Drawer); shared `lib/csv.ts`; `LitigationCasesList`/`DirectorCasesTable` on DataList + FilterBar + **portal AdvocatePicker (fixes clipping)**; `/cases/new` role variant. *Document-taxonomy unification: B-F.*

**M6 — Community.** SOS first and sticky; Speak to Us responsive; appointments/case-tracker on primitives; RTPS content → `lib/scheme-guides.ts` as a Guides tab in `/schemes` (redirect `/community/rtps`); SectionTabs on Tabs; VoiceRecorder/CrisisPanel/ContactPanel; JanSahayak tokens/fonts. *(plvStatus path, public intake: B.)*

**M7 — Social worker.** New `/socialworker/verifications` page (UI; the JSON PATCH wiring is B-2); community detail as Record archetype; `CarePlansPanel` mounted under the case Care Plan tab; PLV, SOS queue, voice messages, media scanning honest copy; Aangan on tokens/Tabs/Dialog; IcpForm on Field; **Queries page restyled, not redirected** (until B-2 appointments bucket).

**M8 — Litigation.** New `/litigation/hearings` (existing data); cases page; LegalSuite without inner aside, Tabs, Field/Button/Dialog, AI errors as Alert (*demo tracker removal: D-2*); invoices page shares an InvoiceCard with HR; EOD panel with Reports sub-nav. `lib/ai-client`: **additive** `claudeCallResult()` only; `claudeCall()` signature untouched; callers migrated inside their owning modules.

**M9 — Director.** Assign page with `CaseSearchInput`, separate hearing-date action; Users on DataList with Dropdown role change + ConfirmDialog; Head Lawyers; hearings shares HearingsList; **EventPipeline: token-only restyle + dedupe** (strip font `@import`, hex → vars; delete `jnp-event-pipeline.tsx` after `/events` reuses it; stub buttons: D-7); **JNA Pro: token/layout fix + unlink demo modules** (persona switcher, phone frame, injected CSS removed) — full rebuild deferred until owner confirms it is a product (D-7); *PII fixture removal: B-1.* When `/events` reuses EventPipeline, the `jnp_ev` draft is read through the existing storage adapter so saved drafts survive; `GET /api/calendar/health` (which creates/deletes a real calendar event) becomes on-demand on the hearings page — confirm the superadmin and TeamCalendar paths do not auto-call it.

**M10 — HR.** Shared InvoiceCard; ExpenseQueue on primitives with RejectWithReason UI (*payload: B-2*); attendance DataList with 44 px buttons; shared `StaffRow` for onboarding/offboarding; `AvatarUpload` on Avatar + IconButton; fix the mislabelled onboarding option (`'Admin'` is shown for value `director`) — label only; the option list stays exactly the API's STAFF_ROLES (socialworker, litigation, hr, finance, administrator, director); grievance inbox Tabs/search; helplines labelled with edit Dialog (same upsert); weekly review pages with Reports sub-nav.

**M11 — Finance, Administrator, Superadmin.** New `/finance/payments` (existing PATCH actions, sequential); spend/salaries on DataList; finance components on primitives; administrator pages cleaned, TicketList state-aware (*rejectedReason payload: B-2*); superadmin StatGrid and Projects forms with surfaced errors (same POST payload); Expenditure default tab My Applications. Finance KPIs consume totals from the existing `GET /api/projects` response — no `lib/fund-maths`, no route edits.

**M12 — Reports.** Hub with live counts and distinct names; `ReportsSubnav`; daily composer/review polish; monthly form with FormSection, sticky actions, **client-side draft** (keyed by user id, cleared on logout and on successful submit, limited to header/metadata fields until the server `draft` status in B-5 is approved; release note that drafts live on the device — D-10), in-app read view, 409 → "Open existing"; weekly form card mode below lg; field form grouped; shared `lib/date-format.ts`; `loading.tsx` for `/reports/*`. *(Server draft status, IST keys: B-5.)*

**M13 — Shared pages.** ChatApp list-or-thread on mobile; appointments with Drawer form; ActivityPlanner Kanban scroll + Dropdown move; training Tabs/i18n; grievance form in Drawer; PolicyViewer (+ `app/policies/page.tsx` title); ResourceDirectory; TeamCalendar; `ProfilePage` as Settings archetype (covers 8 wrappers).

**M14 — Public and auth.** `PublicHeader`/`PublicFooter` with EN/हिं and one contact constant; victim-first landing; session-aware `/` and `/login`; **"Email or mobile" identifier field is B-F (enables a flow)**; form-first register with voice/type choice and field errors (uploads unchanged until B-4); pending page + `SignOutButton` on Button; legal pages on LegalShell; public `/events` and `/jan-sahayak` show a "sign in to generate" notice — AI generation already fails for anonymous visitors because `/api/ai/draft` requires a session (an anonymous path is B-4 / D-9).

**M15 — Cleanup, gates, docs.** Delete files verified dead by `grep -rn` (zero importers): `components/theme-provider.tsx`, `jnp-event-pipeline.tsx`, `ThemeToggle.tsx` once the avatar menu owns theme, redirect-stub loaders, unused landing data; ESLint `no-alert` + `no-restricted-syntax` (inline `<svg>` outside `components/ui`); small script for the `-(token)` and `text-[9–11px]` class regexes with an explicit allow-list (`CaseWorkflowGraph`, `StatusChart` and `LoginForm` inline SVGs; the PDF documents' hex colours; any file still carrying `confirm()`/`alert()` until its module lands); primitives + status-tone usage sheets; i18n dead-key report **and** an untranslated-new-label gate.

## 8. Section B — APPROVAL-REQUIRED (functional / API / data / permissions / product)

> Nothing below is touched without an explicit, item-level yes. Each item: **what is wrong → what I would change → why it needs approval → what I will not do without a yes.**

**B-1 · Privacy — demo fixtures in the client bundle.** `lib/jna-sourced/demo-data.ts` exports `DEMO_TEAM_MEMBERS` (3 phone numbers, 1 personal email), `DEMO_CASES` (fictional-looking client/victim data), `DEMO_ACTIVITIES`, `DEMO_FINANCE_TRANSACTIONS`, `DEMO_TASKS`, imported by client components → shipped to every director's browser. `components/jnp-event-pipeline.tsx` additionally hard-codes funder/grant numbers and project budgets. → Remove the fixture and either unlink those JNA Pro modules or wire them to real endpoints. → Deletes shipped data and changes what those screens show. → I will not delete or rewire it without a yes.

**B-2 · Approval actions sent in a format their API cannot read** (behaviour-enabling fixes; no route changes):
- SW ID verify (dashboard + cases page) posts `application/x-www-form-urlencoded` to a JSON handler → send JSON PATCH with Content-Type. *(Verified: the route already aliases POST→PATCH; no backend change.)*
- SW appointment approve posts `?id=&action=approve` → call PATCH `/api/appointments` with the existing `approve_sw`/`reject_sw` actions; add a `pending_sw` bucket to the Appointments hub.
- ExpenseReport Reject sends no reason → ReasonDialog supplies `notes`.
- Ticket rejection sends `response`+`status` only → also send `rejectedReason`.
→ Each activates a mutation that is currently impossible from the UI. → Not wired without a yes.

**B-3 · Numbers that are wrong by construction** (query changes in server components): director Total/Open Cases from a `limit(15)` query; litigation KPIs from `limit(8)`/`limit(5)`; "Districts active" capped by `$limit: 6`; SW/HR KPI counters that are only ever written as 0 (remove or re-source); SW "Open SOS" ignoring `stage`; HR "Absent" derived from `lastLoginAt` instead of the Attendance model; two "Remaining" definitions on the finance dashboard. → Replace with `countDocuments`/correct filters or remove the widget. → Changes displayed figures used for decisions. → Not changed without a yes (per widget).

**B-4 · Backend logic / route refactors:** `/api/sos` reads `plvStatus` at the wrong path (PLV tier dead; every community SOS stranded); HR dashboard quick-approve posts to legacy routes that blindly set `hr_verified` → should use PATCH `/api/eod-reports/[id]`; onboarding/offboarding role filter includes a non-existent `admin` role; anonymous register uploads hit a 401 route; public Jan Sahayak form submits nowhere; an anonymous, rate-limited AI path for the public planners (`/api/ai/draft` currently requires a session) — or the public pages stay "sign in to generate". → Each is a change to a production data flow. → Not touched without a yes.

**B-5 · Routing / permissions / config:** `proxy.ts` whitelist for `/account-deletion` (Play Store); `/dashboard` `ROLE_HOME` map bounces community and administrator to login; `proxy.ts` + auth routes importing `lib/roles.ts`; director in HR/SW layout allow-lists (pages already whitelist director); `/litigation/invoices` and `/socialworker/reports` reachability; MonthlyReport server `draft` status + IST date keys. → Access and routing semantics. → Not changed without a yes.

**B-6 · Product decisions** (D-1…D-7, see §12): verification-gate exemption for help channels; two care-plan systems; two case-creation forms; two expense-filing systems; Legal Suite demo tracker removal; Event Pipeline stub buttons; hiding Review/Finance/Cheatcodes tabs and the case chat rail from community read-only mounts; public AI generation policy; device-local monthly-report drafts; JNA Pro as product vs prototype; canonical HC tracker and one HC document taxonomy (stored categories unchanged, display aliases only); court identity single home; phone-login identifier field; `/community/file-case` reachability.

## 9. Implementation sequence, ownership and verification

- **Order:** M0 → M1 → (M2a + M3) → M4 → M5 strictly sequential (they touch the shell, then shared dashboard widgets, then `components/shared/*`). M6–M14 may then run in parallel, each with M2b additions as needed.
- **Single owner per multi-importer component:** `QueriesBox/TodoWidget/ActivityAssignmentBanner/FundsOverview` → M4; `CaseSearchInput`, case components → M5; `ExpenseQueue/ExpenseReport/FinancePayQueue` → M11; `HrInvoiceQueue/InvoiceApprovalList/EodReportsPanel` → M12; `SosQueuePanel` → M7; `AvatarUpload` → M10; `ThemeToggle` → M3/M15.
- **Renames carry their translations:** every label rename ("Raise a Concern", "SOS Queue", "Legal AI Tools", "Assign Lawyers", "Daily Note", "Weekly Case Report", "Work Log & Invoice", …) adds its `lib/i18n.ts` entry in the same commit — `t()` falls back to English silently.
- **Merge hot spots:** `lib/nav.ts` (M0/M3 only), `lib/i18n.ts` (every module appends inside a delimited block), `app/globals.css` (M1 only), `components/ui/*` (M2), the four shell files (M3 only).
- **Per module:** `tsc --noEmit` + `npm run build`; read-only desktop + 390 px screenshots on the isolated copy (after approval); functional flows exercised against existing APIs on the local copy only; a one-paragraph module note in `docs/redesign/`.
- **Commit granularity:** one commit per module on `redesign/unified-ui`; nothing to `main`.

## 10. Critique outcomes and corrections applied

Two of three adversarial critiques returned **approve-with-changes**; their required changes are applied above: files added to module lists (`CaseCheatcodes`, `CaseChatPanel`, `CaseAuditLog`, `AvatarUpload`, `ThemeToggle`, landing decorative components, `policies/page.tsx`, `SignOutButton`); finance "Projects & Funds" link removed; director "Weekly Report Review" gated behind B-5; PageTitle store dropped in favour of `PageHeader`-owned h1; `CommunityGate` client mechanism specified (no proxy change); NotificationBell contract preserved; `lib/roles.ts` instead of `lib/nav.ts`; radius namespace left untouched; `claudeCall` signature untouched; M2 split into M2a/M2b; M3→M4→M5 made sequential with single owners; height-contract acceptance criterion; ESLint-based gates; mini-app rebuilds scaled down to token restyles pending D-7; M16-A wording corrected (verify-id is a client body-encoding fix). **Third critique (approve-with-changes) — applied:** SW appointment approval bucket kept in B-2 and "Queries" retained until it lands; weekly review for directors routed through a `/reports` wrapper; litigation Google Calendar embed kept; community QueriesBox kept; Disposal always via `disposeCase`; PLV-stage SOS alerts included until B-4; community tab/chat-rail gating moved to a permission decision (D-5); onboarding fix corrected to a label fix with the API's STAFF_ROLES; `lib/roles.ts` never imported into proxy/API from `lib/nav.ts`; `/socialworker/reports` moved to owner decision and its EOD mount kept; public AI 401 documented with a sign-in notice; ui-gate allow-list and i18n rename gate added; local draft hardened; fund-maths and SOS-filter route refactors dropped (API response / inline literal instead); two navigation modes instead of three; Stepper reserved for stateful flows.

## 11. Decisions needed from the owner (D-#)

1. Exempt Speak to Us / SOS / Chat from the community verification gate? (B-6)
2. Remove the Legal Suite demo Case Tracker? (B-6) — the litigation Google Calendar embed is kept (collapsed).
3. Canonical High Court tracker: 4-stage strip primary, 7-step tree collapsed? (M5)
4. `/community/file-case` reachability; `/socialworker/reports` (SW EOD invoices) linked? (B-5)
5. Hide Review / Finance / Cheatcodes tabs and the case chat rail from community read-only case views? (permission change)
6. `/account-deletion` public; director access to HR/SW routes? (B-5)
7. Event Pipeline and JNA Pro: products to rebuild, or prototypes to unlink? (M9 / B-1)
8. Retire `/socialworker/reports` (SW EOD invoices feed `/finance/salaries`) or link it? (B-5)
9. Public planners: "sign in to generate" notice, or an anonymous AI path? (B-4)
10. Monthly-report drafts stored on the device (field devices may be shared)? (M12)
11. Approve each of B-1 … B-5 individually.

## Appendix
- `02-preserve-list.md` — the 388 preservation items by area.
- Raw extracts (high/medium issues, duplicates, keep-lists) retained outside the repo for traceability.
