# Adinath Growth Platform — Infrastructure

Self-hosted open-source growth stack for Adinath Yoga & Meditation Bengaluru.
Design: `docs/superpowers/specs/` · Phase plan: `docs/superpowers/plans/` · ADRs: `docs/adr/`

> **Single-repo decision (2026-12-14):** all functionalities live in this repository
> (`adinath-growth-platform`). See `docs/adr/0001-single-repository-consolidation.md`.
> The standalone `shivaram19/open-carrusel` repo is a read-only archive.

## Repo layout

| Path | What it is |
|---|---|
| `open-carrusel/` | **Operator Studio** — Next.js carousel builder, AI chat (OpenAI), knowledge shelf, plugins, approval gateway, prompt lab, observatory, Docker image |
| `docker-compose.yml` | Production stack (VPS): Twenty, Chatwoot, n8n, Evolution API, Postgres, Redis, Caddy |
| `caddy/Caddyfile` | TLS reverse proxy (crm.*/chat.*/n8n.*/evo.*) |
| `workflows/` | n8n workflow exports — the integration layer (checked into git, importable) |
| `mocks/` | Ghost mock servers for local simulation (no Docker/VPS needed) |
| `hub/` | Adinath Growth Hub — thin custom frontend (server + static pages) over the platform |
| `scripts/` | Ops scripts (backup) |

Phase 2 adds: `workflows/campaign-form-capture.json`, `nurture-drip.json`, `content-scheduler.json`, `post-attribution.json` (January campaign) and `npm run simulate2` (13 campaign-flow checks FR-1..FR-7).

## Quick start — Operator Studio (single repo)

```bash
git clone https://github.com/shivaram19/adinath-growth-platform.git
cd adinath-growth-platform/open-carrusel
npm install
# set OPENAI_API_KEY in .env.local
npm run dev        # Studio at http://localhost:3000
npm run doctor     # 8 verification suites
```

Oracle Always Free deployment: `open-carrusel/docs/deploy-oracle.md`.

## Quick start — local mock mode (no Docker required)

Validates the real lead-capture flows end-to-end against mock servers:

```bash
cp .env.example .env
npm install
npm run mock              # terminal 1: ghost mock server (port 8765)
npm run import-workflows  # load workflows into n8n (stop n8n first if running)
npx n8n update:workflow --all --active=true   # activate (webhooks only fire when active)
npm run n8n               # terminal 2: start n8n (port 5678)
npm run simulate          # terminal 3: fires test events and asserts results
npm run hub               # terminal 4 (optional): Growth Hub UI on http://localhost:8770
```

Growth Hub mock logins: `admin / adinath123` (owner) · `staff / adinath123` (member).

- `npm run simulate2` — January campaign flows (13 checks)
- `npm run simulate:hub` — Growth Hub frontend e2e: auth gates, kanban, cockpit, scoreboard, landing-page form through the real n8n flow (32 checks)
- `npm run simulate:flows` — peak-utilization flows: FAQ auto-reply, review requests, review→testimonial content with approval, AI review replies, win-back, lead scoring, booking reminders (19 checks)
- `npm run simulate:ai` — AI service endpoints + formal verification of live traces (11 checks)
- `npm run simulate:all` — all five suites

What the simulation proves: an inbound WhatsApp/Chatwoot inquiry flows through
the real n8n workflows and produces (1) a person created in the (mock) CRM with
a source tag, and (2) an auto-reply sent via the (mock) Evolution API.

## Services (production, behind Caddy TLS)

| Subdomain | App | Purpose |
|---|---|---|
| crm.* | Twenty | Leads & pipelines |
| chat.* | Chatwoot | Conversations (WhatsApp, web chat, email) |
| n8n.* | n8n | Integration layer / automation |
| evo.* | Evolution API | WhatsApp Business API |

## Ops

- Start: `docker compose up -d`
- Logs: `docker compose logs -f <service>`
- Backup: `scripts/backup.sh` (nightly cron on host)

## Phase status

- [x] Phase 1 — design + plan + mock-environment flows validated locally (14/14)
- [x] Phase 2 — campaign FRs + workflows + e2e checks validated locally (13/13)
- [x] Growth Hub — thin frontend (Today, Leads, Cockpit, Scoreboard, Value map, landing page) validated locally (32/32)
- [x] Peak-utilization flows — FAQ auto-reply, GBP review requests, review→content approval loop, win-back (15/15)
- [ ] Phase 1+2 — VPS deployment (needs real domain, SMTP, WhatsApp business number)
- [ ] Phase 3 — Learn: Metabase attribution dashboard
