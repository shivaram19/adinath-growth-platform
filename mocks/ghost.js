#!/usr/bin/env node
/**
 * Ghost mock server — stands in for the external services the platform talks to,
 * so the real n8n flows can be validated without a VPS, WhatsApp, or Twenty:
 *
 *   - Evolution API-compatible surface (WhatsApp Business API):
 *       instance management, webhook registration, message sending (outbox log)
 *   - Twenty CRM-compatible GraphQL surface:
 *       createPerson mutation, people query (with createdAt gte filter)
 *   - Simulator endpoints that fire the same webhook payloads the real
 *     Chatwoot / Evolution would fire:
 *       POST /simulate/chatwoot-lead       (conversation_created -> lead-captured)
 *       POST /simulate/whatsapp-inbound    (messages.upsert -> wa-autoreply)
 *
 * State persists to mocks/data/*.json. Zero dependencies (Node >= 18).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.GHOST_PORT || 8765);
const N8N_BASE = process.env.N8N_BASE || 'http://localhost:5678';
const DATA_DIR = path.join(__dirname, 'data');
for (const f of ['persons.json', 'outbox.json', 'webhooks.json']) {
  const p = path.join(DATA_DIR, f);
  if (!fs.existsSync(p)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(p, '[]');
  }
}
const load = (f) => {
  const p = path.join(DATA_DIR, f);
  if (!fs.existsSync(p)) { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(p, '[]'); }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
};
const save = (f, v) => fs.writeFileSync(path.join(DATA_DIR, f), JSON.stringify(v, null, 2));

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try {
    const parsed = JSON.parse(raw || '{}');
    // tolerate double-encoded JSON bodies (some clients stringify twice)
    return typeof parsed === 'string' ? JSON.parse(parsed) : parsed;
  } catch { return {}; }
}

process.on('unhandledRejection', (err) => console.error('[ghost] unhandled rejection (downstream down?):', err.message));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const body = req.method === 'POST' ? await readBody(req) : {};
  const json = (code, payload) => {
    res.writeHead(code, { 'content-type': 'application/json' });
    res.end(JSON.stringify(payload));
  };

  // --- health ---
  if (url.pathname === '/healthz') return json(200, { ok: true, service: 'ghost' });

  // ============ Evolution API surface ============
  if (url.pathname === '/instance/fetchInstances') {
    return json(200, [{ instance: { instanceName: 'adinath', state: 'open' } }]);
  }
  if (url.pathname === '/instance/create') {
    return json(201, { instance: { instanceName: body.instanceName || 'adinath', status: 'created' } });
  }
  const conn = url.pathname.match(/^\/instance\/connectionState\/([\w-]+)$/);
  if (conn) return json(200, { instance: { instanceName: conn[1], state: 'open' } });
  const wh = url.pathname.match(/^\/webhook\/set\/([\w-]+)$/);
  if (wh && req.method === 'POST') {
    const hooks = load('webhooks.json');
    // replace any existing registration for the same instance+url (idempotent, like Evolution)
    const kept = hooks.filter((h) => !(h.instance === wh[1] && h.url === body.url));
    kept.push({ instance: wh[1], url: body.url, events: body.events || [] });
    save('webhooks.json', kept);
    return json(200, { webhook: body });
  }
  const send = url.pathname.match(/^\/message\/sendText\/([\w-]+)$/);
  if (send && req.method === 'POST') {
    const outbox = load('outbox.json');
    const entry = {
      instance: send[1],
      to: body.number,
      text: body.text,
      sentAt: new Date().toISOString(),
    };
    outbox.push(entry);
    save('outbox.json', outbox);
    console.log(`[ghost] WA outbox <= to=${entry.to}: ${String(entry.text).slice(0, 80)}...`);
    return json(200, { key: { id: `wamid.ghost.${outbox.length}` }, sent: true });
  }

  // ============ Twenty CRM GraphQL surface ============
  if (url.pathname === '/graphql' && req.method === 'POST') {
    const query = body.query || '';
    console.log('[ghost] /graphql hit | query snippet:', String(query).slice(0, 90), '| body keys:', Object.keys(body).join(','));
    // createPerson mutation ( Twenty shape: createPerson(data: {...}) )
    if (query.includes('createPerson')) {
      const input = (body.variables && (body.variables.input || body.variables.data)) || {};
      const persons = load('persons.json');
      const person = {
        id: `person-${persons.length + 1}`,
        name: input.name || 'Unknown',
        emails: input.emails,
        phones: input.phones,
        customFields: input.customFields || {},
        createdAt: new Date().toISOString(),
      };
      persons.push(person);
      save('persons.json', persons);
      console.log(`[ghost] CRM person created: ${person.name} (source=${person.customFields['Lead Source']})`);
      return json(200, { data: { createPerson: { id: person.id, name: person.name } } });
    }
    // people query with createdAt gte filter
    if (query.includes('people(')) {
      let persons = load('persons.json');
      const gte = body.variables && body.variables.filter && body.variables.filter.createdAt && body.variables.filter.createdAt.gte;
      if (gte) persons = persons.filter((p) => p.createdAt >= gte);
      return json(200, { data: { people: { edges: persons.map((p) => ({ node: p })) } } });
    }
    return json(400, { errors: [{ message: 'ghost: unsupported query' }] });
  }

  // ============ Simulator ============
  if (url.pathname === '/simulate/chatwoot-lead' && req.method === 'POST') {
    // Mirrors Chatwoot's conversation_created webhook payload
    try {
      const payload = {
        event: 'conversation_created',
        conversation: {
          id: 90000 + Math.floor(Math.random() * 9999),
          channel: body.channel || 'whatsapp', // whatsapp | web_widget | email
          meta: { sender: { name: body.senderName || 'Test Lead', phone_number: body.phone || '+919999999999', email: body.email || null } },
          messages: [{ content: body.message || 'test inquiry' }],
        },
      };
      const r = await fetch(`${N8N_BASE}/webhook/lead-captured`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
      });
      return json(r.status, { fired: 'lead-captured', n8nStatus: r.status });
    } catch (err) {
      console.error('[ghost] lead-captured fire failed:', err.message);
      return json(502, { fired: 'lead-captured', error: err.message });
    }
  }
  if (url.pathname === '/simulate/whatsapp-inbound' && req.method === 'POST') {
    // Mirrors Evolution's messages.upsert webhook payload
    try {
      const payload = {
        event: 'messages.upsert',
        instance: 'adinath',
        data: {
          key: { remoteJid: `${String(body.from || '919800000001').replace(/\D/g, '')}@s.whatsapp.net`, fromMe: false },
          pushName: body.pushName || 'Test Person',
          message: { conversation: body.text || 'Hi, I want to join yoga classes' },
        },
      };
      const hooks = load('webhooks.json');
      const targets = hooks.filter((h) => (h.events || []).includes('MESSAGES_UPSERT'));
      const results = [];
      for (const h of targets) {
        const r = await fetch(h.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
        results.push({ url: h.url, status: r.status });
      }
      return json(200, { fired: 'MESSAGES_UPSERT', targets: results });
    } catch (err) {
      console.error('[ghost] MESSAGES_UPSERT fire failed:', err.message);
      return json(502, { fired: 'MESSAGES_UPSERT', error: err.message });
    }
  }

  if (url.pathname === '/state') {
    return json(200, { persons: load('persons.json'), outbox: load('outbox.json'), webhooks: load('webhooks.json') });
  }
  return json(404, { error: `ghost: no route ${req.method} ${url.pathname}` });
});

server.listen(PORT, () => console.log(`[ghost] listening on http://localhost:${PORT} (n8n at ${N8N_BASE})`));
