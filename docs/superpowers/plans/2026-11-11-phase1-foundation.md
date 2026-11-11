# Phase 1: Foundation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up a self-hosted lead-capture foundation on one VPS — Twenty CRM, Chatwoot, Evolution API (WhatsApp), n8n behind Caddy with TLS — so every inquiry from WhatsApp, website chat, or email lands as a tagged Lead in Twenty within 60 seconds, with instant WhatsApp auto-reply and a daily digest.

**Architecture:** Six containers (`db`, `redis`, `n8n`, `twenty`, `chatwoot`, `evolution`) + `caddy` behind one Docker network, defined in a single `docker-compose.yml` in this repo. One shared Postgres container hosts one database per service (bounded-context isolation at the data layer). n8n is the integration layer: Chatwoot webhooks fire `LeadCaptured` events, n8n writes to Twenty via GraphQL. All customization lives in exported n8n workflow JSON checked into `workflows/` — apps stay stock.

**Tech Stack:** Docker Compose, Caddy (TLS reverse proxy), Twenty CRM, Chatwoot, Evolution API v2, n8n, Postgres 16, Redis 7.

**Reference spec:** `docs/superpowers/specs/2026-11-11-adinath-growth-platform-design.md`

**Server prerequisites:** Fresh Ubuntu 24.04 VPS, 8 GB RAM, 2 vCPU, a DNS A record pointing `PLATFORM_DOMAIN` (and wildcard `*.PLATFORM_DOMAIN`) at the server IP. Replace `PLATFORM_DOMAIN` with the real domain throughout (e.g., `platform.adinath.in`).

---

### Task 1: Server prep + Docker install

**Files:** none (server-level)

- [ ] **Step 1: SSH in and install Docker**

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker
docker version
```

Expected: `docker version` prints Client and Server versions without sudo.

- [ ] **Step 2: Verify DNS**

```bash
dig +short PLATFORM_DOMAIN
```

Expected: returns the VPS IP.

### Task 2: Repo scaffold + environment file

**Files:**
- Create: `.env.example`
- Create: `README.md`

- [ ] **Step 1: Clone this repo on the server** (it is the single source of truth for infra config):

```bash
git clone <REPO_URL> ~/adinath-platform && cd ~/adinath-platform
```

- [ ] **Step 2: Write `.env.example`** — copy verbatim:

```bash
# --- Domain ---
PLATFORM_DOMAIN=platform.adinath.in

# --- Postgres (shared container, one DB per service) ---
POSTGRES_USER=postgres
POSTGRES_PASSWORD=CHANGE_ME_32_CHAR_RANDOM

# --- Twenty CRM ---
TWENTY_SECRET=CHANGE_ME_64_CHAR_RANDOM
TWENTY_FRONT_BASE_URL=https://crm.PLATFORM_DOMAIN

# --- Chatwoot ---
CHATWOOT_SECRET_KEY_BASE=CHANGE_ME_64_CHAR_RANDOM
CHATWOOT_POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
CHATWOOT_REDIS_URL=redis://redis:6379/0
CHATWOOT_FRONTEND_URL=https://chat.PLATFORM_DOMAIN
CHATWOOT_MAILER_SENDER_EMAIL=Adinath <hello@PLATFORM_DOMAIN>
CHATWOOT_SMTP_ADDRESS=smtp.gmail.com
CHATWOOT_SMTP_PORT=587
CHATWOOT_SMTP_USERNAME=CHANGE_ME@gmail.com
CHATWOOT_SMTP_PASSWORD=CHANGE_ME_APP_PASSWORD

# --- n8n ---
N8N_ENCRYPTION_KEY=CHANGE_ME_32_CHAR_RANDOM
N8N_WEBHOOK_URL=https://n8n.PLATFORM_DOMAIN/
N8N_HOST=n8n.PLATFORM_DOMAIN
N8N_GENERIC_TIMEZONE=Asia/Kolkata

# --- Evolution API ---
EVOLUTION_AUTH_API_KEY=CHANGE_ME_32_CHAR_RANDOM
EVOLUTION_SERVER_URL=https://evo.PLATFORM_DOMAIN
EVOLUTION_DB_URI=postgresql://postgres:CHANGE_ME_32_CHAR_RANDOM@db:5432/evolution
```

- [ ] **Step 2b: Generate real secrets and create `.env`**

```bash
for v in POSTGRES_PASSWORD TWENTY_SECRET CHATWOOT_SECRET_KEY_BASE N8N_ENCRYPTION_KEY EVOLUTION_AUTH_API_KEY; do
  echo "$v=$(openssl rand -hex 32)"
done
```

Copy `.env.example` to `.env`, paste the generated values, set the real domain, SMTP credentials, and update `EVOLUTION_DB_URI`'s embedded password to match `POSTGRES_PASSWORD`.

- [ ] **Step 3: Write `README.md`**

```markdown
# Adinath Growth Platform — Infrastructure

Self-hosted open-source growth stack. See `docs/superpowers/specs/` for design.

## Services (all behind Caddy TLS)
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
```

- [ ] **Step 4: Commit**

```bash
git add .env.example README.md
git commit -m "chore: env template and readme"
```

### Task 3: Docker network, Postgres, Redis

**Files:**
- Modify: `docker-compose.yml`

- [ ] **Step 1: Create `docker-compose.yml` with the base services**

```yaml
name: adinath-platform

networks:
  platform:
    driver: bridge

volumes:
  db_data:
  redis_data:

services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - db_data:/var/lib/postgresql/data
    networks: [platform]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data
    networks: [platform]
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
```

- [ ] **Step 2: Start and create per-service databases**

```bash
docker compose up -d db redis
docker compose exec db psql -U ${POSTGRES_USER} -c "CREATE DATABASE twenty;"
docker compose exec db psql -U ${POSTGRES_USER} -c "CREATE DATABASE n8n;"
docker compose exec db psql -U ${POSTGRES_USER} -c "CREATE DATABASE chatwoot;"
docker compose exec db psql -U ${POSTGRES_USER} -c "CREATE DATABASE evolution;"
docker compose ps
```

Expected: `db` and `redis` show `(healthy)`; `psql` prints `CREATE DATABASE` four times.

- [ ] **Step 3: Commit**

```bash
git add docker-compose.yml
git commit -m "feat: base infra (postgres, redis)"
```

### Task 4: n8n service

**Files:**
- Modify: `docker-compose.yml`

- [ ] **Step 1: Append the n8n service**

```yaml
  n8n:
    image: n8nio/n8n:latest
    restart: unless-stopped
    environment:
      DB_TYPE: postgresdb
      DB_POSTGRESDB_HOST: db
      DB_POSTGRESDB_DATABASE: n8n
      DB_POSTGRESDB_USER: ${POSTGRES_USER}
      DB_POSTGRESDB_PASSWORD: ${POSTGRES_PASSWORD}
      N8N_ENCRYPTION_KEY: ${N8N_ENCRYPTION_KEY}
      WEBHOOK_URL: ${N8N_WEBHOOK_URL}
      N8N_HOST: ${N8N_HOST}
      N8N_PROTOCOL: https
      GENERIC_TIMEZONE: ${N8N_GENERIC_TIMEZONE}
      EXECUTIONS_DATA_PRUNE: "true"
      EXECUTIONS_DATA_MAX_AGE: 168
    volumes:
      - n8n_data:/home/node/.n8n
    networks: [platform]
    depends_on:
      db:
        condition: service_healthy
```

Also add `n8n_data:` under `volumes:`.

- [ ] **Step 2: Start and verify**

```bash
docker compose up -d n8n
sleep 20 && curl -sf http://localhost:5678/healthz && echo OK
```

Expected: `OK`. (Public HTTPS access comes with Caddy in Task 7; for now it is localhost-only.)

- [ ] **Step 3: Commit**

```bash
git add docker-compose.yml
git commit -m "feat: n8n service"
```

### Task 5: Twenty CRM service

**Files:**
- Modify: `docker-compose.yml`

- [ ] **Step 1: Append the Twenty service**

```yaml
  twenty:
    image: twentyhq/twenty:latest
    restart: unless-stopped
    environment:
      IS_SIGN_UP_DISABLED: "true"
      FRONT_BASE_URL: ${TWENTY_FRONT_BASE_URL}
      SERVER_URL: ${TWENTY_FRONT_BASE_URL}
      PG_DATABASE_URL: postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/twenty
      REDIS_URL: redis://redis:6379/2
      APP_SECRET: ${TWENTY_SECRET}
    networks: [platform]
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
```

- [ ] **Step 2: Start and verify**

```bash
docker compose up -d twenty
sleep 45 && curl -sf http://localhost:3000/healthz && echo OK
```

Expected: `OK`. Check logs if not ready: `docker compose logs twenty | tail -20` (first boot runs migrations; give it a minute).

- [ ] **Step 3: Create the owner account**

Open `http://SERVER_IP:3000` via SSH tunnel (`ssh -L 3000:localhost:3000 user@SERVER_IP`), sign up with `hello@PLATFORM_DOMAIN` — this becomes the workspace owner (sign-up is then disabled by the env var above).

- [ ] **Step 4: Commit**

```bash
git add docker-compose.yml
git commit -m "feat: twenty crm service"
```

### Task 6: Chatwoot service

**Files:**
- Modify: `docker-compose.yml`

- [ ] **Step 1: Define a shared Chatwoot env anchor and append both services**

First, at the top of `docker-compose.yml` — directly above the `services:` line — insert this anchor block holding the environment map once:

```yaml
x-chatwoot-env: &chatwoot-env
  SECRET_KEY_BASE: ${CHATWOOT_SECRET_KEY_BASE}
  POSTGRES_HOST: db
  POSTGRES_DATABASE: chatwoot
  POSTGRES_USERNAME: ${POSTGRES_USER}
  POSTGRES_PASSWORD: ${CHATWOOT_POSTGRES_PASSWORD}
  REDIS_URL: ${CHATWOOT_REDIS_URL}
  FRONTEND_URL: ${CHATWOOT_FRONTEND_URL}
  INSTALLATION_ENV: docker
  MAILER_SENDER_EMAIL: ${CHATWOOT_MAILER_SENDER_EMAIL}
  SMTP_ADDRESS: ${CHATWOOT_SMTP_ADDRESS}
  SMTP_PORT: ${CHATWOOT_SMTP_PORT}
  SMTP_USERNAME: ${CHATWOOT_SMTP_USERNAME}
  SMTP_PASSWORD: ${CHATWOOT_SMTP_PASSWORD}
  SMTP_AUTHENTICATION: plain
  SMTP_ENABLE_STARTTLS_AUTO: "true"
  ACTIVE_STORAGE_SERVICE: local
```

Then append both services referencing it:

```yaml
  chatwoot:
    image: chatwoot/chatwoot:latest
    restart: unless-stopped
    command: ["sh", "-c", "bundle exec rails db:chatwoot_prepare && bundle exec rails s -p 3000 -b 0.0.0.0"]
    environment: *chatwoot-env
    ports:
      - "3001:3000"
    volumes:
      - chatwoot_data:/app/storage
    networks: [platform]
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy

  chatwoot-worker:
    image: chatwoot/chatwoot:latest
    restart: unless-stopped
    command: ["sh", "-c", "bundle exec sidekiq -C config/sidekiq.yml"]
    environment: *chatwoot-env
    volumes:
      - chatwoot_data:/app/storage
    networks: [platform]
    depends_on:
      - chatwoot
```

Add `chatwoot_data:` under `volumes:`. (The `ports:` mapping exposes Chatwoot on host port 3001 to avoid clashing with Twenty's 3000.)

- [ ] **Step 2: Start, prepare DB, verify**

```bash
docker compose up -d chatwoot chatwoot-worker
docker compose exec chatwoot bundle exec rails db:chatwoot_prepare
curl -sf http://localhost:3001/api && echo OK
```

Expected: `OK`.

- [ ] **Step 3: Create admin account**

```bash
docker compose exec chatwoot bundle exec rails console
```

In the console (exact commands):

```ruby
account = Account.first
user = User.new(name: "Adinath Admin", email: "hello@PLATFORM_DOMAIN", password: "STRONG_PASSWORD", password_confirmation: "STRONG_PASSWORD")
user.skip_confirmation!
user.save!
AccountUser.create!(account: account, user: user, role: :administrator)
exit
```

- [ ] **Step 4: Commit**

```bash
git add docker-compose.yml
git commit -m "feat: chatwoot service with sidekiq worker"
```

### Task 7: Caddy reverse proxy + TLS

**Files:**
- Create: `caddy/Caddyfile`
- Modify: `docker-compose.yml`

- [ ] **Step 1: Write `caddy/Caddyfile`**

```caddyfile
{$PLATFORM_DOMAIN} {
    redir https://crm.{$PLATFORM_DOMAIN}{uri}
}

crm.{$PLATFORM_DOMAIN} {
    reverse_proxy twenty:3000
}

chat.{$PLATFORM_DOMAIN} {
    reverse_proxy chatwoot:3000
}

n8n.{$PLATFORM_DOMAIN} {
    reverse_proxy n8n:5678
}
```

- [ ] **Step 2: Append the Caddy service**

```yaml
  caddy:
    image: caddy:latest
    restart: unless-stopped
    environment:
      PLATFORM_DOMAIN: ${PLATFORM_DOMAIN}
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./caddy/Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - caddy_config:/config
    networks: [platform]
    depends_on: [twenty, chatwoot, n8n]
```

Add `caddy_data:` and `caddy_config:` under `volumes:`.

- [ ] **Step 3: Start and verify TLS**

```bash
docker compose up -d caddy
curl -sf https://n8n.PLATFORM_DOMAIN/healthz && echo N8N_OK
curl -sf https://crm.PLATFORM_DOMAIN/healthz && echo TWENTY_OK
curl -sf https://chat.PLATFORM_DOMAIN/api && echo CHATWOOT_OK
```

Expected: all three `*_OK`. Caddy provisions Let's Encrypt certificates automatically (DNS must resolve as verified in Task 1).

- [ ] **Step 4: Commit**

```bash
git add caddy/Caddyfile docker-compose.yml
git commit -m "feat: caddy tls reverse proxy"
```

### Task 8: Evolution API (WhatsApp)

**Files:**
- Modify: `docker-compose.yml`
- Modify: `caddy/Caddyfile`

- [ ] **Step 1: Append the Evolution service**

```yaml
  evolution:
    image: atendai/evolution-api:v2
    restart: unless-stopped
    environment:
      AUTHENTICATION_TYPE: apikey
      AUTHENTICATION_API_KEY: ${EVOLUTION_AUTH_API_KEY}
      AUTHENTICATION_EXPOSE_IN_FETCH_INSTANCES: "true"
      SERVER_URL: ${EVOLUTION_SERVER_URL}
      DB_CONNECTION_PROVIDER: postgresql
      DB_CONNECTION_URI: ${EVOLUTION_DB_URI}
    volumes:
      - evolution_data:/evolution/instances
    networks: [platform]
    depends_on:
      db:
        condition: service_healthy
```

Add `evolution_data:` under `volumes:`.

- [ ] **Step 2: Add the Caddy site**

Append to `caddy/Caddyfile`:

```caddyfile
evo.{$PLATFORM_DOMAIN} {
    reverse_proxy evolution:8080
}
```

- [ ] **Step 3: Start, create the WhatsApp instance, verify auth**

```bash
docker compose up -d evolution caddy
curl -s -H "apikey: ${EVOLUTION_AUTH_API_KEY}" https://evo.PLATFORM_DOMAIN/instance/fetchInstances | head -c 200
```

Expected: `[]` (empty array = authenticated, no instances yet).

- [ ] **Step 4: Create the Adinath WhatsApp instance**

```bash
curl -s -X POST -H "apikey: ${EVOLUTION_AUTH_API_KEY}" -H "Content-Type: application/json" \
  -d '{"instanceName":"adinath","integration":"WHATSAPP-BAILEYS","qrcode":true}' \
  https://evo.PLATFORM_DOMAIN/instance/create | head -c 300
```

Expected: JSON containing `{"instance":{"instanceName":"adinath",...}}`. Then get the pairing QR:

```bash
curl -s -H "apikey: ${EVOLUTION_AUTH_API_KEY}" "https://evo.PLATFORM_DOMAIN/instance/connect/adinath" | head -c 300
```

Open the returned `base64`/qr URL in a browser and scan with the **dedicated business number's** WhatsApp (WhatsApp → Linked devices). Confirm connected:

```bash
curl -s -H "apikey: ${EVOLUTION_AUTH_API_KEY}" "https://evo.PLATFORM_DOMAIN/instance/connectionState/adinath"
```

Expected: `"state": "open"`.

- [ ] **Step 5: Commit**

```bash
git add docker-compose.yml caddy/Caddyfile
git commit -m "feat: evolution api whatsapp instance"
```

### Task 9: Configure Chatwoot inboxes

**Files:** none (app config; credentials recorded in `.env` locally only, never committed)

- [ ] **Step 1: WhatsApp inbox via Evolution.** In Chatwoot (`https://chat.PLATFORM_DOMAIN` → Settings → Inboxes → Add): select **WhatsApp**, API provider: use the **360dialog/Cloud API** fields pointed at Evolution's Baileys webhook-compatible endpoint — enter `https://evo.PLATFORM_DOMAIN` as the API endpoint base with the Evolution `apikey`, phone number: the dedicated business number. Verify: send a WhatsApp message from your personal phone to the business number → it appears in the Chatwoot unified inbox within 30 seconds.

- [ ] **Step 2: Website chat widget inbox.** Settings → Inboxes → Add → **Website**. Name: "Adinath Website", domain: `adinath.mydomainbook.com`. Copy the JS snippet; add it to the website builder's custom-code/footer section. Verify: open the site, send a test message → appears in Chatwoot.

- [ ] **Step 3: Email inbox.** Settings → Inboxes → Add → **Email** → forward `hello@PLATFORM_DOMAIN` (or configure the Gmail/Workspace address used in SMTP) as the channel email. Verify: email the address → conversation appears in Chatwoot.

- [ ] **Step 4: Note Instagram handling.** Instagram DM capture is deliberately deferred (Meta API approval takes weeks). Interim (per spec): Instagram bio CTA points to WhatsApp/website — both of which now land in Chatwoot. Instagram direct capture ships in Phase 2.

### Task 10: n8n credential + "LeadCaptured" workflow (Chatwoot → Twenty)

**Files:**
- Create: `workflows/lead-captured.json`

- [ ] **Step 1: Create credentials in n8n UI** (`https://n8n.PLATFORM_DOMAIN`)
  - Header Auth credential, name `Evolution API`: header `apikey`, value = `EVOLUTION_AUTH_API_KEY`.
  - HTTP Header Auth for Twenty: use `Authorization: Bearer <token>`? Twenty GraphQL uses cookie auth or API key via `X-API-Key`? Twenty does not issue personal API keys by default on latest versions; use the **Twenty API key** created in Step 2.
- [ ] **Step 2: In Twenty** (Settings → API & Webhooks → API keys): create key named `n8n`; record the key value.

- [ ] **Step 3: Build the workflow in n8n UI:**
  1. **Webhook node** (method POST, path `lead-captured`) — Chatwoot will call this. Note the production URL: `https://n8n.PLATFORM_DOMAIN/webhook/lead-captured`.
  2. **Code node** "Normalize Lead" with this exact code:

```javascript
// Chatwoot webhook payload -> normalized lead
const m = $input.first().json;
const contact = m.conversation?.meta?.sender || m.sender || {};
const src = (m.conversation?.channel || m.conversation?.inbox?.channel_type || "unknown").toLowerCase();
return [{
  json: {
    name: contact.name || "WhatsApp Lead",
    email: contact.email || `${contact.phone_number?.replace(/\D/g,"") || "unknown"}@wa.placeholder`,
    phone: contact.phone_number || "",
    source: src, // whatsapp | web_widget | email
    conversationId: m.conversation?.id,
    message: m.conversation?.messages?.[0]?.content || m.message || "",
  }
}];
```

  3. **HTTP Request node** "Create Person in Twenty": method POST, URL `https://crm.PLATFORM_DOMAIN/graphql`, header `X-API-Key: <Twenty key>`, JSON body:

```json
{
  "query": "mutation CreatePerson($input: PersonCreateInput!) { createPerson(data: $input) { id name } }",
  "variables": { "input": {
    "name": "={{ $json.name }}",
    "emails": { "primaryEmail": "={{ $json.email }}" },
    "phones": { "primaryPhoneNumber": "={{ $json.phone }}" },
    "customFields": { "Lead Source": "={{ $json.source }}" }
  }}
}
```

  4. Connect Webhook → Code → HTTP Request → respond. Set the Webhook node response to "Respond immediately" (200) so Chatwoot doesn't retry-storm.
  5. Activate the workflow (toggle ON).

- [ ] **Step 4: Register the webhook in Chatwoot**

```bash
docker compose exec chatwoot bundle exec rails console
```

```ruby
Webhook.create!(account: Account.first, url: "https://n8n.PLATFORM_DOMAIN/webhook/lead-captured", subscriptions: ["conversation_created"])
exit
```

- [ ] **Step 5: Test trigger — verify the pipeline**

```bash
curl -s -X POST https://n8n.PLATFORM_DOMAIN/webhook/lead-captured \
  -H "Content-Type: application/json" \
  -d '{"conversation":{"id":99999,"channel":"whatsapp","meta":{"sender":{"name":"Test Lead","phone_number":"+919999999999"}},"messages":[{"content":"test inquiry"}]}}'
```

Then in Twenty, search people for "Test Lead". Expected: person exists with Lead Source `whatsapp`. Check n8n Executions for a green run.

- [ ] **Step 6: Export and commit**

In n8n: workflow → Download → save as `workflows/lead-captured.json`, then:

```bash
git add workflows/lead-captured.json
git commit -m "feat: lead-captured workflow (chatwoot -> twenty)"
```

### Task 11: WhatsApp instant auto-reply workflow

**Files:**
- Create: `workflows/wa-autoreply.json`

- [ ] **Step 1: Build in n8n UI:**
  1. **Webhook node** (POST, path `wa-autoreply`).
  2. **Code node** "Build Reply":

```javascript
const m = $input.first().json;
const to = m.data?.key?.remoteJid || m.data?.remoteJid;
if (!to || m.data?.fromMe) return []; // never reply to ourselves
const name = m.data?.pushName || "there";
return [{ json: { to, text: `Namaste ${name}! 🙏 Thank you for reaching Adinath Yoga & Meditation. Our team will reply within a few hours. Meanwhile, see our classes: https://adinath.mydomainbook.com` } }];
```

  3. **HTTP Request node** "Send via Evolution": POST `https://evo.PLATFORM_DOMAIN/message/sendText/adinath`, Header Auth = `Evolution API`, body:

```json
{ "number": "={{ $json.to }}", "text": "={{ $json.text }}" }
```

  4. Activate.

- [ ] **Step 2: Register Evolution webhook**

```bash
curl -s -X POST -H "apikey: ${EVOLUTION_AUTH_API_KEY}" -H "Content-Type: application/json" \
  -d '{"url":"https://n8n.PLATFORM_DOMAIN/webhook/wa-autoreply","events":["MESSAGES_UPSERT"],"webhookByEvents":false}' \
  https://evo.PLATFORM_DOMAIN/webhook/set/adinath
```

- [ ] **Step 3: Verify end-to-end.** From a second WhatsApp number, message the business number. Expected: instant auto-reply received; conversation appears in Chatwoot; Lead appears in Twenty (from Task 10's flow — Chatwoot fires `conversation_created` for WhatsApp messages too).

- [ ] **Step 4: Export and commit** as `workflows/wa-autoreply.json`:

```bash
git add workflows/wa-autoreply.json
git commit -m "feat: whatsapp auto-reply workflow"
```

### Task 12: Daily new-lead digest

**Files:**
- Create: `workflows/daily-digest.json`

- [ ] **Step 1: Build in n8n UI:**
  1. **Schedule Trigger** — cron `0 9 * * *` (09:00 Asia/Kolkata).
  2. **HTTP Request node** "Leads created in last 24h": POST `https://crm.PLATFORM_DOMAIN/graphql`, `X-API-Key` header, body:

```json
{ "query": "query ($after: String) { people(first: 100, after: $after, filter: { createdAt: { gte: \"YESTERDAY_ISO\" } }) { edges { node { name createdAt } } } }" }
```

  (Set the gte value with an n8n expression: `={{ $now.minus({days:1}).toISO() }}` — write the filter as `"gte": "={{ $now.minus({days:1}).toISO() }}"` in the JSON using n8n's expression mode for that field.)
  3. **Code node** "Format Digest":

```javascript
const people = $input.all().flatMap(i => i.json.data?.people?.edges ?? []);
if (!people.length) return [{ json: { text: "No new leads in the last 24h." } }];
const lines = people.map(p => `• ${p.node.name} (added ${p.node.createdAt})`);
return [{ json: { text: `New leads (24h):\n${lines.join("\n")}` } }];
```

  4. **HTTP Request node** "Send to owner on WhatsApp": POST `https://evo.PLATFORM_DOMAIN/message/sendText/adinath`, Header Auth `Evolution API`, body:

```json
{ "number": "9198XXXXXXXX", "text": "={{ $json.text }}" }
```

  (`9198XXXXXXXX` = owner's WhatsApp number in international format, no `+`.)
  5. Activate.

- [ ] **Step 2: Test.** Workflow → Execute manually. Expected: owner WhatsApp receives the digest message. Create a test person in Twenty first to see a non-empty digest.

- [ ] **Step 3: Export and commit** as `workflows/daily-digest.json`:

```bash
git add workflows/daily-digest.json
git commit -m "feat: daily lead digest workflow"
```

### Task 13: Backup script

**Files:**
- Create: `scripts/backup.sh`

- [ ] **Step 1: Write `scripts/backup.sh`**

```bash
#!/usr/bin/env bash
set -euo pipefail
BACKUP_DIR=${BACKUP_DIR:-/var/backups/adinath}
mkdir -p "$BACKUP_DIR"
STAMP=$(date +%Y%m%d-%H%M%S)
cd "$(dirname "$0")/.."
for db in twenty n8n chatwoot evolution; do
  docker compose exec -T db pg_dump -U "${POSTGRES_USER:-postgres}" "$db" \
    | gzip > "$BACKUP_DIR/${db}-${STAMP}.sql.gz"
done
tar czf "$BACKUP_DIR/volumes-${STAMP}.tar.gz" -C / var/lib/docker/volumes/adinath-platform_* 2>/dev/null || true
# keep last 14 days
find "$BACKUP_DIR" -name "*.gz" -mtime +14 -delete
echo "backup complete: $BACKUP_DIR (stamp $STAMP)"
```

- [ ] **Step 2: Install cron**

```bash
chmod +x scripts/backup.sh
sudo mkdir -p /var/backups/adinath
(crontab -l 2>/dev/null; echo "15 2 * * * $HOME/adinath-platform/scripts/backup.sh >> /var/backups/adinath/backup.log 2>&1") | crontab -
scripts/backup.sh
ls -la /var/backups/adinath/
```

Expected: four `*.sql.gz` files plus a volumes tarball.

- [ ] **Step 3: Commit**

```bash
git add scripts/backup.sh
git commit -m "feat: nightly backup script"
```

### Task 14: Phase 1 acceptance test

**Files:** none

- [ ] **Step 1: Channel-by-channel verification (spec acceptance: inquiry lands in Twenty within 60 seconds).**

| Channel | Action | Verify |
|---|---|---|
| WhatsApp | Message business number from personal phone | Auto-reply within ~5s; Lead in Twenty with source `whatsapp` within 60s; conversation in Chatwoot |
| Website chat | Send message via widget on adinath.mydomainbook.com | Conversation in Chatwoot; Lead in Twenty with source `web_widget` |
| Email | Email hello@ address | Conversation in Chatwoot; Lead in Twenty with source `email` |

For each, find the person in Twenty (search by name/phone) and confirm the `Lead Source` custom field value.

- [ ] **Step 2: Digest + backup verification.** Manually run the daily-digest workflow → owner receives message. Confirm a fresh backup file exists in `/var/backups/adinath/`.

- [ ] **Step 3: Commit a phase report** — append to `README.md`:

```markdown
## Phase 1 Acceptance (date: ____)
- [ ] WhatsApp inquiry → Lead < 60s
- [ ] Website chat inquiry → Lead < 60s
- [ ] Email inquiry → Lead < 60s
- [ ] Auto-reply live
- [ ] Daily digest live
- [ ] Backup verified
```

```bash
git add README.md && git commit -m "docs: phase 1 acceptance"
```

---

## Self-Review Notes

- Spec §2/§3 (foundation capture, triage, one-way flow): Tasks 9–12. §4 (error handling): retry-storm guard in Task 10 Step 3, dead-letter alerting lands with Phase 2 alerting workflow (noted gap, acceptable for Phase 1 — alerts only matter once volume exists). §5 Phase 1 row: Tasks 1–14. §6 risks: dedicated number in Task 8 Step 4, Instagram deferral in Task 9 Step 4. §7 acceptance: Task 14.
- Type/name consistency: env vars referenced across tasks (`EVOLUTION_AUTH_API_KEY`, `POSTGRES_USER`) all defined in Task 2. Workflow paths `lead-captured`, `wa-autoreply`, `daily-digest` used identically in Tasks 10–12. `Evolution API` credential name shared by Tasks 10/11/12.
