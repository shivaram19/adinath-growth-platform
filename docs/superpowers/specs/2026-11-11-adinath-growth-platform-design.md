# Adinath Growth Platform — Design Spec

**Date:** 2026-11-11
**Business:** Adinath Yoga & Meditation Bengaluru (https://adinath.mydomainbook.com/) — yoga classes, workshops & retreats, teacher training, 1-on-1 sessions. Founder-led small team.
**Goal:** One self-hosted, open-source platform covering CRM, leads management, social media management, and marketing — with attribution that shows which strategies convert, so the team can test campaigns (starting with the January "New Year resolution" season) and keep what works.

## 1. Decision summary

- **Build approach:** Composable best-of-breed open-source stack, self-hosted on one VPS. No from-scratch platform. Apps stay stock and upgradeable; our code lives in a thin integration layer (n8n workflows + config) organized with Domain-Driven Design.
- **Reference precedents:** Twenty + Mautic + n8n growth stack; Twenty + Chatwoot single-VPS compose (Use Apify guide); n8n + Evolution API WhatsApp automation stack (Railway template); n8n lead-capture and UTM-attribution workflow templates.
- **Hosting:** Single VPS (start 8 GB RAM, ~$10–15/mo), Docker Compose, team has technical help.
- **Channels:** Instagram, Facebook, WhatsApp, email/newsletter, website/Google.
- **Offers:** regular classes, workshops & retreats, teacher training, 1-on-1 personal sessions.

## 2. Architecture

Six stock services behind one docker-compose file, plus our integration layer.

| Domain (bounded context) | App | Responsibility |
|---|---|---|
| Leads & Sales | Twenty CRM | Contact, Lead, Deal; one pipeline per offer |
| Conversations | Chatwoot | WhatsApp, Instagram DM, website chat, email inboxes — first landing point for inquiries |
| Marketing & Campaigns | Mautic | Campaigns, segments, nurture journeys, lead scoring, landing-page forms |
| Publishing | Postiz | IG/FB scheduling, content calendar, UTM links |
| Attribution & Analytics | Metabase | Campaign → lead → deal → revenue dashboard |
| Integration | n8n + Evolution API + Cal.com | Event flows between domains; WhatsApp Business API; 1-on-1 bookings |

**Core rule:** data flows one way via domain events; each app is replaceable without touching the others.

**Domain events:** `LeadCaptured`, `ConversationHandedOff`, `DealWon`, `CampaignSent`. n8n is the event bus.

**Stock vs. modified:** Twenty, Chatwoot, Mautic, Postiz, Metabase stay stock. Our customizations: Twenty custom objects/pipelines per offer, Mautic templates & segments, n8n workflows (our main codebase), optional theming.

## 3. Data flow (lead lifecycle)

1. **Capture.** Inquiry via Instagram DM, WhatsApp, website chat, or Mautic landing-page form. Entry points append UTM/source metadata (`source=instagram`, `campaign=new-year-2027`).
2. **Triage.** n8n `LeadCaptured` handler: create/update person in Twenty as Lead in the correct pipeline; open/attach Chatwoot conversation for fast human reply; enroll contact in the matching Mautic nurture segment. WhatsApp automation runs through Evolution API (Meta-compliant Business API).
3. **Nurture.** Mautic journeys per offer: day-0 welcome, day-2 testimonial, day-5 offer expiry. Engagement feeds lead score in Twenty.
4. **Conversion.** Twenty pipeline stages per offer: Lead → Qualified → Enrolled / Deal Won. 1-on-1 sessions booked via self-hosted Cal.com.
5. **Attribution.** `DealWon` + original UTM → Metabase shows channel/campaign/post-type → leads → revenue. This is the strategy scoreboard.

## 4. Error handling

- Failed n8n events are queued and retried; repeated failure routes to a dead-letter list and alerts the owner by email/WhatsApp. A lead failing to reach the CRM is never silent.
- Each n8n workflow ships with a test-trigger payload so integrations are verifiable end-to-end after every deploy.
- Metabase attribution queries validated against known campaign data.

## 5. Phased delivery

| Phase | Weeks | Ships |
|---|---|---|
| 1 — Foundation | 1–2 | VPS + compose (Twenty, Chatwoot, Evolution API, n8n); all inboxes live; inquiry → Lead in Twenty with source tag; WhatsApp auto-reply; daily new-lead digest. Win: zero lost DMs, response-time tracking. |
| 2 — Reach | 3–4 | Add Mautic + Postiz (+ Cal.com). Pilot: January "New Year, New You" campaign — landing page, nurture sequence, Postiz calendar (4 posts/week IG/FB with UTM links), booking for intro sessions. Pipelines for all four offers in Twenty. |
| 3 — Learn | 5–6 | Add Metabase. Attribution dashboard. 4-week retrospective on January data: which strategies converted; decide investment. |

## 6. Risks & mitigations

- **Instagram DM automation limits (Meta API):** Phase 1 focuses on capture + fast human reply; automation only where the API allows.
- **WhatsApp:** Evolution API requires a dedicated number; keep personal numbers separate.
- **Scope creep toward custom app:** resist modifying app cores; customization lives in the integration layer so upgrades stay clean.
- **Single VPS:** 8 GB suffices for all six services; backup volume + off-site DB dumps before each phase go-live.

## 7. Testing

- Each n8n workflow has a test trigger with a sample lead payload; run after each deploy.
- Phase acceptance: Phase 1 — a test inquiry from each channel lands in Twenty within 60 seconds; Phase 2 — pilot campaign email + scheduled post verified end-to-end; Phase 3 — dashboard numbers reconcile with a known deal.
