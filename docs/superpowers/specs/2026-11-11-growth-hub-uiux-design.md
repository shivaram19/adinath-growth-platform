# Adinath Growth Hub — UI/UX Design

**Date:** 2026-11-11
**Parent spec:** `2026-11-11-adinath-growth-platform-design.md` (§2 architecture, §5 Phase 3 "Learn")
**Approved approach:** A — thin "Growth Hub" shell. Custom pages only where stock UIs fail the founder's daily questions; everything else embedded or deep-linked.

## 1. What this is

One small custom web app — the **Adinath Growth Hub** — that gives the founder a single login and a single daily surface over the six stock services (Twenty, Chatwoot, Mautic, Postiz, Metabase, n8n + Evolution API). It is *not* a replacement CRM; stock apps keep their own UIs and are embedded or deep-linked. Our custom code stays in the integration layer philosophy: the hub reads via the same API surfaces the ghost mocks already emulate, so it is built and verified **mock-first** and deploys to the VPS unchanged.

## 2. Users & context

- Founder + 1–2 staff, non-technical day-to-day. Phone-first usage is expected (WhatsApp-native business).
- Roles: **Owner** (all pages incl. Settings) and **Member** (Today, Leads, Inbox, Campaigns, content — no Settings/billing).
- English UI; lead names/messages may be Kannada (UTF-8 throughout).
- Day 1 is a zero-list start: every list, campaign, and scoreboard has a designed empty state with the *next action*.

## 3. Sitemap (13 pages)

| # | Page | Custom or embedded | Primary job |
|---|---|---|---|
| 1 | Login | Custom | Session login for the hub (stock apps keep own auth, deep-linked) |
| 2 | **Today / Overview** | Custom | "What needs me now": unresponded conversations, new leads, today's posts, campaign sign-ups, response time; integration health strip |
| 3 | Leads pipeline | Custom (reads Twenty) | Kanban by stage (Lead → Qualified → Enrolled), filter by source/campaign/offer |
| 4 | Lead detail | Custom | Timeline: source + UTM, chat transcripts, emails sent, notes, deal stage |
| 5 | Inbox / Conversations | Chatwoot embed | Reply to WhatsApp / IG / web chat |
| 6 | Campaigns list | Custom | All campaigns: sign-ups, nurture health, posts live, status badge |
| 7 | **Campaign Cockpit** | Custom | Per-campaign funnel (post view → form → lead → enrolled → paid), nurture send status, this week's scheduled posts, approval queue |
| 8 | Content calendar | Postiz embed | IG/FB scheduling |
| 9 | **Strategy Scoreboard** | Custom (+ Metabase embed) | channel / campaign / post-type → leads → deals → ₹; Keep/Kill badges; 4-week trend |
| 10 | Reports | Metabase embeds | Deeper analytics for the retrospective |
| 11 | Bookings | Cal.com embed | 1-on-1 session bookings |
| 12 | Settings | Custom | Integration health (per-service green/amber/red + last error), team members, notification prefs |
| 13 | Campaign landing page (customer-facing) | Custom static + Mautic form | "Join the 21-Day Challenge" — the one public page |

Plus three system surfaces: the daily-digest email template (matches Today page), a dead-letter/error alert view (Settings → Health), and empty states everywhere.

In mock mode, embed pages (5, 8, 10, 11) render an integration-aware placeholder ("connects when the VPS is up") with the deep link — no iframes to dead hosts.

## 4. Core UX decisions

- **Navigation:** left sidebar on desktop; bottom tab bar (5 items: Today, Leads, Inbox, Campaigns, More) on ≤768 px.
- **Today is the product.** Needs-action section first (unresponded > 2 h, nurture failures, posts pending approval), then today's numbers. Digest emails deep-link to the exact page.
- **Kanban over tables** for leads; cards show name, source icon, campaign tag, last-touch, hotness. Keyboard-navigable.
- **Approval loop baked in:** content-scheduler drafts → founder approves in Campaign Cockpit (or replies "ok" on WhatsApp) → Postiz schedules. AI drafts are never auto-published.
- **Visual language:** calm, warm, yoga-brand — off-white background, deep green + terracotta accents, one clean sans (system stack / Inter), generous whitespace. Color is reserved for status: green = won/ok, amber = needs action, red = failed. WCAG AA contrast.
- **Customer landing page:** single column, mobile-first, hero = resolution hook, social proof, early-bird price with a real deadline, one form (name, WhatsApp number, consent checkbox — DPDP), sticky CTA, < 3 s on 4G.
- **Errors are visible, never silent:** integration-health strip on Today; dead-lettered leads surface as a red banner with retry.

## 4. Outcome contract — every component earns its place

Every component in the platform must derive measurable value toward the expected outcome: **more enrollments at known cost, and knowing which strategy produced them.** The outcome numbers:

1. **Leads captured** — no inquiry lost
2. **Time to first response** — speed converts
3. **Nurture engagement** — sign-ups become attendees
4. **Deals won / enrollments** — the business result
5. **Attributed revenue** — which strategy produced it
6. **Reliability** — zero dead-lettered leads

Component → outcome mapping (enforced by the hub's Value Map page; idle components show amber):

| Component | Role in the chain | Producing-value signal |
|---|---|---|
| Chatwoot | Capture every inquiry, one inbox | conversations captured |
| WhatsApp (Evolution) | Instant first response | messages sent |
| Twenty CRM | Pipeline truth → deals | persons / deals won |
| Mautic | Nurture → enrollment | nurture emails sent |
| Postiz | Organic reach → attributed leads | publish touches |
| n8n | Integration reliability | dead letters = 0 (inverted) |
| Growth Hub | Daily action + strategy decisions | open needs-action items |

A component that is idle (zero value over the window) is not neutral — it is dead weight: it costs VPS memory, attention, and upgrade risk. The Value Map page exists to make that visible before the monthly bill does.

## 5. Technical shape (mock-first)

- `hub/server.js` — zero-dep Node static server + `/api/*` read endpoints that proxy to the ghost mock (URLS from `.env`). Serves `hub/public/`.
- `hub/public/` — server-rendered-ish static HTML pages + shared `assets/style.css`, `assets/app.js`; no build step, no framework (matches repo's zero-dep style).
- Auth: single shared login (session cookie, hardcoded users in env for mock mode) — Owner/Member roles enforced server-side on `/api` and page render. SSO deferred.
- Reads only from: ghost `/state` (all stores), Twenty GraphQL `people(`, Mautic, Postiz, attribution store — same surfaces Phases 1–2 verified.
- E2E: `mocks/run-tests-hub.js` — page serves, API shapes, landing-page form → webhook → lead appears in hub, health reflects injected state, zero states render.

## 6. Build order

- **P0:** server shell + design system, Today, Leads Kanban, Lead detail, Settings/health.
- **P1:** Campaigns list, Campaign Cockpit, customer landing page.
- **P2:** Strategy Scoreboard, embed/link pages, digest template.
- Embeds (Chatwoot/Postiz/Metabase/Cal.com) land at VPS time; mock mode ships placeholders.

## 7. Out of scope (YAGNI)

- No custom CRM write paths beyond stage moves and notes (stock Twenty remains the editor of record).
- No mobile native app (responsive web only).
- No multi-tenant, billing, or SSO.
- No Meta ads manager UI (organic only per Phase 2).
