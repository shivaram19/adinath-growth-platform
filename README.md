# Adinath Growth Platform — Infrastructure

Self-hosted open-source growth stack for Adinath Yoga & Meditation Bengaluru.
Design: `docs/superpowers/specs/` · Phase plan: `docs/superpowers/plans/`

## Repo layout

| Path | What it is |
|---|---|
| `docker-compose.yml` | Production stack (VPS): Twenty, Chatwoot, n8n, Evolution API, Postgres, Redis, Caddy |
| `caddy/Caddyfile` | TLS reverse proxy (crm.*/chat.*/n8n.*/evo.*) |
| `workflows/` | n8n workflow exports — the integration layer (checked into git, importable) |
| `mocks/` | Ghost mock servers for local simulation (no Docker/VPS needed) |
| `scripts/` | Ops scripts (backup) |

Phase 2 adds: `workflows/campaign-form-capture.json`, `nurture-drip.json`, `content-scheduler.json`, `post-attribution.json` (January campaign) and `npm run simulate2` (13 campaign-flow checks FR-1..FR-7).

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
```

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
- [ ] Phase 1+2 — VPS deployment (needs real domain, SMTP, WhatsApp business number)
- [ ] Phase 3 — Learn: Metabase attribution dashboard
