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
for (const f of ['persons.json', 'outbox.json', 'webhooks.json', 'mautic_contacts.json', 'campaign_members.json', 'email_outbox.json', 'postiz_posts.json', 'postiz_hooks.json', 'attribution.json', 'conversations.json', 'deals.json', 'dead_letters.json', 'reviews.json', 'review_requests.json', 'content_drafts.json', 'bookings.json', 'review_replies.json']) {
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
    if (!body.number || !body.text) return json(400, { error: 'number and text are required' });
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
    // updatePerson mutation (merge customFields) — Twenty shape: updatePerson(id, data)
    if (query.includes('updatePerson')) {
      const persons = load('persons.json');
      const id = (body.variables && (body.variables.id || (body.variables.where && body.variables.where.id))) || null;
      const input = (body.variables && (body.variables.input || body.variables.data)) || {};
      const p = persons.find((x) => x.id === id);
      if (!p) return json(404, { errors: [{ message: `ghost: no person ${id}` }] });
      p.customFields = { ...(p.customFields || {}), ...(input.customFields || {}) };
      save('persons.json', persons);
      console.log(`[ghost] CRM person updated: ${p.name} (fields=${Object.keys(input.customFields || {}).join(',')})`);
      return json(200, { data: { updatePerson: { id: p.id, name: p.name } } });
    }
    // people query with createdAt gte/lte filters
    if (query.includes('people(')) {
      let persons = load('persons.json');
      const gte = body.variables && body.variables.filter && body.variables.filter.createdAt && body.variables.filter.createdAt.gte;
      const lte = body.variables && body.variables.filter && body.variables.filter.createdAt && body.variables.filter.createdAt.lte;
      if (gte) persons = persons.filter((p) => p.createdAt >= gte);
      if (lte) persons = persons.filter((p) => p.createdAt <= lte);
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
      const convos = load('conversations.json');
      convos.push({
        id: payload.conversation.id,
        channel: body.channel || 'whatsapp',
        senderName: body.senderName || 'Test Lead',
        phone: body.phone || '+919999999999',
        message: body.message || 'test inquiry',
        status: 'open',
        createdAt: new Date().toISOString(),
      });
      save('conversations.json', convos);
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

  // ============ Mautic API surface (Marketing domain) ============
  if (url.pathname === '/api/contacts/new' && req.method === 'POST') {
    const contacts = load('mautic_contacts.json');
    const existing = contacts.find((c) => c.email === body.email);
    if (existing) {
      existing.tags = [...new Set([...(existing.tags || []), ...(body.tags || [])])];
      existing.name = body.name || existing.name;
      save('mautic_contacts.json', contacts);
      return json(200, { contact: { id: existing.id, fields: { email: existing.email, name: existing.name, tags: existing.tags } } });
    }
    const contact = { id: contacts.length + 1, email: body.email, name: body.name || 'Unknown', phone: body.phone || '', tags: body.tags || [] };
    contacts.push(contact);
    save('mautic_contacts.json', contacts);
    console.log(`[ghost] Mautic contact created: ${contact.email} (tags=${contact.tags.join(',') || 'none'})`);
    return json(200, { contact: { id: contact.id, fields: { email: contact.email, name: contact.name, tags: contact.tags } } });
  }
  const contactGet = url.pathname.match(/^\/api\/contacts\/(\d+)$/);
  if (contactGet) {
    const c = load('mautic_contacts.json').find((x) => x.id === Number(contactGet[1]));
    return c ? json(200, { contact: c }) : json(404, { error: 'contact not found' });
  }
  const campAdd = url.pathname.match(/^\/api\/campaigns\/(\d+)\/contact\/(\d+)\/add$/);
  if (campAdd && req.method === 'POST') {
    const members = load('campaign_members.json');
    if (!members.find((m) => m.campaignId === Number(campAdd[1]) && m.contactId === Number(campAdd[2]))) {
      members.push({ campaignId: Number(campAdd[1]), contactId: Number(campAdd[2]), addedAt: new Date().toISOString() });
      save('campaign_members.json', members);
      console.log(`[ghost] contact ${campAdd[2]} enrolled in campaign ${campAdd[1]}`);
    }
    return json(200, { success: true });
  }
  const campMembers = url.pathname.match(/^\/api\/campaigns\/(\d+)\/members$/);
  if (campMembers) {
    const members = load('campaign_members.json').filter((m) => m.campaignId === Number(campMembers[1]));
    return json(200, { members: members.map((m) => ({ contactId: m.contactId })) });
  }
  const emailSend = url.pathname.match(/^\/api\/emails\/(\d+)\/send\/contact\/(\d+)$/);
  if (emailSend && req.method === 'POST') {
    const contacts = load('mautic_contacts.json');
    const c = contacts.find((x) => x.id === Number(emailSend[2]));
    const out = load('email_outbox.json');
    out.push({ to: c ? c.email : `contact-${emailSend[2]}@unknown`, emailId: Number(emailSend[1]), contactId: Number(emailSend[2]), sentAt: new Date().toISOString() });
    save('email_outbox.json', out);
    console.log(`[ghost] Mautic email ${emailSend[1]} sent to contact ${emailSend[2]} (${c?.email})`);
    return json(200, { success: true });
  }

  // ============ Postiz API surface (Publishing domain) ============
  if (url.pathname === '/public/v1/channels') {
    return json(200, { channels: [{ id: 'instagram', name: 'Instagram' }, { id: 'facebook', name: 'Facebook' }] });
  }
  if (url.pathname === '/public/v1/posts' && req.method === 'POST') {
    const posts = load('postiz_posts.json');
    const entry = { id: `post-${posts.length + 1}`, status: 'scheduled', date: body.date, posts: body.posts || [], createdAt: new Date().toISOString() };
    posts.push(entry);
    save('postiz_posts.json', posts);
    console.log(`[ghost] Postiz post scheduled: ${entry.id} (${(entry.posts || []).length} channels)`);
    return json(200, { id: entry.id, status: 'scheduled' });
  }
  if (url.pathname === '/postiz/webhook' && req.method === 'POST') {
    const hooks = load('postiz_hooks.json');
    hooks.push({ url: body.url, events: ['post.published'] });
    save('postiz_hooks.json', hooks);
    return json(200, { webhook: body });
  }

  // ============ Attribution store (until Metabase in Phase 3) ============
  if (url.pathname === '/attribution' && req.method === 'POST') {
    const touches = load('attribution.json');
    const touch = { source: body.source || 'unknown', campaign: body.campaign || 'unknown', content: (body.content || '').slice(0, 200), recordedAt: new Date().toISOString() };
    touches.push(touch);
    save('attribution.json', touches);
    console.log(`[ghost] attribution touch: source=${touch.source} campaign=${touch.campaign}`);
    return json(200, { recorded: true });
  }

  // ============ Simulator ============
  if (url.pathname === '/simulate/form-submit' && req.method === 'POST') {
    // Mirrors a Mautic landing-page form submission hitting the campaign-form webhook
    try {
      const payload = {
        formId: 1,
        fields: {
          name: body.name || 'Campaign Lead',
          email: body.email || `lead${Date.now()}@example.com`,
          phone: body.phone || '',
          campaign: body.campaign || 'new-year-2027',
        },
      };
      const r = await fetch(`${N8N_BASE}/webhook/campaign-form`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
      });
      return json(r.status, { fired: 'campaign-form', n8nStatus: r.status });
    } catch (err) {
      console.error('[ghost] campaign-form fire failed:', err.message);
      return json(502, { fired: 'campaign-form', error: err.message });
    }
  }
  if (url.pathname === '/simulate/post-publish' && req.method === 'POST') {
    // Marks a scheduled Postiz post published and fires its webhook per channel
    try {
      const posts = load('postiz_posts.json');
      const post = posts.find((p) => p.id === body.postId);
      if (!post) return json(404, { error: `no post ${body.postId}` });
      post.status = 'published';
      post.publishedAt = new Date().toISOString();
      save('postiz_posts.json', posts);
      const hooks = load('postiz_hooks.json');
      const results = [];
      for (const ch of post.posts || []) {
        const payload = { event: 'post.published', post: { id: post.id, integration: ch.integration, content: ch.content || '' } };
        for (const h of hooks) {
          const r = await fetch(h.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
          results.push({ channel: ch.integration, status: r.status });
        }
      }
      return json(200, { published: post.id, fired: results });
    } catch (err) {
      console.error('[ghost] post-publish simulate failed:', err.message);
      return json(502, { error: err.message });
    }
  }

  if (url.pathname === '/simulate/conversation-resolve' && req.method === 'POST') {
    const convos = load('conversations.json');
    const c = convos.find((x) => String(x.id) === String(body.id));
    if (!c) return json(404, { error: 'no conversation' });
    c.status = 'resolved';
    save('conversations.json', convos);
    return json(200, { resolved: c.id });
  }
  if (url.pathname === '/simulate/deal-won' && req.method === 'POST') {
    const persons = load('persons.json');
    const p = persons.find((x) => x.id === body.personId);
    if (!p) return json(404, { error: 'no person' });
    p.customFields = { ...(p.customFields || {}), Stage: 'Enrolled' };
    save('persons.json', persons);
    const deals = load('deals.json');
    const deal = {
      id: `deal-${deals.length + 1}`,
      personId: p.id,
      personName: p.name,
      amount: Number(body.amount) || 0,
      campaign: body.campaign || (p.customFields && p.customFields.Campaign) || 'unknown',
      source: body.source || (p.customFields && p.customFields['Lead Source']) || 'unknown',
      wonAt: new Date().toISOString(),
    };
    deals.push(deal);
    save('deals.json', deals);
    return json(200, { deal });
  }
  if (url.pathname === '/simulate/dead-letter' && req.method === 'POST') {
    const dl = load('dead_letters.json');
    const entry = { id: `dl-${dl.length + 1}`, lead: body.lead || 'unknown lead', reason: body.reason || 'workflow failed', at: new Date().toISOString() };
    dl.push(entry);
    save('dead_letters.json', dl);
    return json(200, { entry });
  }

  // ============ Reputation & retention surfaces ============
  if (url.pathname === '/review-requests' && req.method === 'POST') {
    const reqs = load('review_requests.json');
    const entry = { to: body.to, name: body.name || 'unknown', sentAt: new Date().toISOString() };
    reqs.push(entry);
    save('review_requests.json', reqs);
    return json(200, { recorded: true });
  }
  if (url.pathname === '/content-drafts' && req.method === 'POST') {
    const drafts = load('content_drafts.json');
    const entry = { id: `draft-${drafts.length + 1}`, platform: body.platform || 'instagram', text: body.text || '', reviewAuthor: body.reviewAuthor || '', rating: body.rating || null, status: 'pending_approval', createdAt: new Date().toISOString() };
    drafts.push(entry);
    save('content_drafts.json', drafts);
    return json(200, { draft: entry });
  }
  if (url.pathname === '/content-drafts/approve' && req.method === 'POST') {
    const drafts = load('content_drafts.json');
    const d = drafts.find((x) => x.id === body.id);
    if (!d) return json(404, { error: 'no draft' });
    d.status = 'approved';
    d.approvedAt = new Date().toISOString();
    save('content_drafts.json', drafts);
    return json(200, { draft: d });
  }
  if (url.pathname === '/simulate/new-review' && req.method === 'POST') {
    try {
      const reviews = load('reviews.json');
      const review = { id: `rev-${reviews.length + 1}`, author: body.author || 'Google User', rating: Number(body.rating) || 5, text: body.text || '', receivedAt: new Date().toISOString() };
      reviews.push(review);
      save('reviews.json', reviews);
      const r = await fetch(`${N8N_BASE}/webhook/new-review`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ event: 'review.created', review }),
      });
      return json(r.status, { fired: 'new-review', n8nStatus: r.status, review });
    } catch (err) {
      return json(502, { fired: 'new-review', error: err.message });
    }
  }
  if (url.pathname === '/simulate/class-completed' && req.method === 'POST') {
    try {
      const r = await fetch(`${N8N_BASE}/webhook/class-completed`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ event: 'class.completed', attendee: { name: body.name || 'Student', phone: body.phone || '919800000003' } }),
      });
      return json(r.status, { fired: 'class-completed', n8nStatus: r.status });
    } catch (err) {
      return json(502, { fired: 'class-completed', error: err.message });
    }
  }
  if (url.pathname === '/simulate/stale-lead' && req.method === 'POST') {
    const persons = load('persons.json');
    const daysAgo = Number(body.daysAgo) || 20;
    const person = {
      id: `person-${persons.length + 1}`,
      name: body.name || 'Stale Lead',
      emails: [{ email: body.email || `stale${Date.now()}@example.com` }],
      phones: [{ phone: body.phone || '919800000004' }],
      customFields: { 'Lead Source': body.source || 'whatsapp', Campaign: body.campaign || '' },
      createdAt: new Date(Date.now() - daysAgo * 24 * 3600 * 1000).toISOString(),
    };
    persons.push(person);
    save('persons.json', persons);
    return json(200, { person });
  }
  if (url.pathname === '/simulate/agent-reply' && req.method === 'POST') {
    const convos = load('conversations.json');
    const c = convos.find((x) => String(x.id) === String(body.conversationId));
    if (!c) return json(404, { error: 'no conversation' });
    c.firstResponseAt = new Date().toISOString();
    save('conversations.json', convos);
    return json(200, { conversation: c });
  }

  if (url.pathname === '/review-replies' && req.method === 'POST') {
    const replies = load('review_replies.json');
    const entry = { id: `reply-${replies.length + 1}`, reviewAuthor: body.author || '', rating: body.rating || null, text: body.text || '', createdAt: new Date().toISOString() };
    replies.push(entry);
    save('review_replies.json', replies);
    return json(200, { reply: entry });
  }
  if (url.pathname === '/simulate/booking' && req.method === 'POST') {
    const bookings = load('bookings.json');
    const startsInHours = body.startsInHours == null ? 20 : Number(body.startsInHours);
    const booking = {
      id: `booking-${bookings.length + 1}`,
      name: body.name || 'Client',
      phone: String(body.phone || '919800000005').replace(/\D/g, ''),
      startsAt: new Date(Date.now() + startsInHours * 3600 * 1000).toISOString(),
      reminded: false,
      createdAt: new Date().toISOString(),
    };
    bookings.push(booking);
    save('bookings.json', bookings);
    return json(200, { booking });
  }
  if (url.pathname === '/bookings/reminded' && req.method === 'POST') {
    const bookings = load('bookings.json');
    const b = bookings.find((x) => x.id === body.id);
    if (!b) return json(404, { error: 'no booking' });
    b.reminded = true;
    b.remindedAt = new Date().toISOString();
    save('bookings.json', bookings);
    return json(200, { booking: b });
  }

  if (url.pathname === '/state') {
    return json(200, {
      persons: load('persons.json'),
      outbox: load('outbox.json'),
      webhooks: load('webhooks.json'),
      mauticContacts: load('mautic_contacts.json'),
      campaignMembers: load('campaign_members.json'),
      emailOutbox: load('email_outbox.json'),
      postizPosts: load('postiz_posts.json'),
      postizHooks: load('postiz_hooks.json'),
      attribution: load('attribution.json'),
      conversations: load('conversations.json'),
      deals: load('deals.json'),
      deadLetters: load('dead_letters.json'),
      reviews: load('reviews.json'),
      reviewRequests: load('review_requests.json'),
      contentDrafts: load('content_drafts.json'),
      bookings: load('bookings.json'),
      reviewReplies: load('review_replies.json'),
    });
  }
  return json(404, { error: `ghost: no route ${req.method} ${url.pathname}` });
});

server.listen(PORT, () => console.log(`[ghost] listening on http://localhost:${PORT} (n8n at ${N8N_BASE})`));
