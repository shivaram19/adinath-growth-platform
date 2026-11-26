# Reverse Engineering the Open-Source Domain Leaders

**Date:** 2026-11-26
**Method:** feature-level analysis of the open-source projects small businesses and agencies actually run (GitHub, self-hosted), mapped against our stack. Each feature gets a decision: **ADOPT** (port now, mock-first), **ADAPT** (ours differs deliberately), **SKIP** (wrong for a 1–2 person studio), with the reason.

## Projects analyzed

| Project | What it is | Why it's the reference |
|---|---|---|
| [Twenty](https://github.com/twentyhq/twenty) | Open-source CRM (our CRM) | Modern pipeline UX, custom objects, workflows |
| [Chatwoot](https://github.com/chatwoot/chatwoot) | Open-source support inbox (our inbox) | Automation rules, canned responses, SLA tracking |
| [Mautic](https://github.com/mautic/mautic) | Open-source marketing automation (our marketing) | Lead scoring rules, campaign builder, segments |
| [Postiz](https://github.com/gitroomhq/postiz-app) | Open-source social scheduler (our publishing) | AI content, analytics, evergreen recycling |
| [OpenGMB](https://github.com/synectus/OpenGMB) | Open-source Google Business Profile manager | Reviews + approval rules, rank tracking, Q&A |
| [Cal.com](https://github.com/calcom/cal.com) | Open-source scheduling (our bookings) | Reminders, routing forms, no-show reduction |
| [awesome-n8n-templates](https://github.com/enescingoz/awesome-n8n-templates) | 280+ community workflows | What people actually automate for lead-gen |

## Feature decisions

### From Twenty (CRM)
- **ADOPT — lead scoring on the record.** Twenty users grade leads so the hottest float up. We have `/ai/score-lead` but nothing called it: now `lead-captured` scores every new lead and stores `Lead Score` + `Lead Grade` on the person; the hub kanban shows the grade badge. A scoring endpoint nobody calls is dead weight — this wires it in.
- **ADAPT — pipelines per offer.** Twenty models separate pipelines; our four offers share one stage set with an offer tag. Right for 1–2 people; revisit at 3+ staff.
- **SKIP — custom objects.** Overkill for a studio.

### From Chatwoot (inbox)
- **ADAPT — automation rules → our FAQ auto-reply.** Chatwoot's rule engine (if keyword → label/reply) is what our `wa-autoreply` v2 already does at the WhatsApp layer.
- **BACKLOG — intent labels on conversations.** Chatwoot labels conversations by topic for reporting. Needs a conversation-id bridge between Evolution and Chatwoot on the VPS; noted, not faked.
- **ADOPT (done earlier) — SLA tracking.** Chatwoot's response-time SLAs → our median-first-response metric.

### From Mautic (marketing)
- **ADOPT — score-decay-free simple grading.** Mautic's full scoring UI is heavy; we take the outcome (A/B/C grade per lead) without the rule builder.
- **SKIP — visual campaign builder.** Our nurture is one fixed drip; the founder edits emails, not flowcharts.

### From Postiz (publishing)
- **ADAPT — AI content.** Postiz's AI assistant → our AI Service drafts (testimonials from reviews), which Postiz then schedules. Same capability, our data.
- **BACKLOG — evergreen recycling.** Re-queue top posts monthly. Valuable once ≥20 posts exist; pointless at zero. Revisit after 4 weeks of January data.

### From OpenGMB (reputation)
- **ADOPT — owner reply drafts for every review.** OpenGMB's core loop is review → reply. Our review-to-content only handled ≥4★ for posts; now every review also gets an AI-drafted owner reply (warm thanks for 4–5★, service-recovery script for ≤3★) recorded for the owner to paste on Google.
- **BACKLOG — rank tracking.** Needs live GBP API; VPS-time.

### From Cal.com (bookings)
- **ADOPT — appointment reminders.** Cal.com's reminder emails cut no-shows; ours are WhatsApp reminders at 24h and 1h before a 1-on-1 session. No-show reduction is one of the best-measured effects in scheduling research (systematic reviews of reminder systems in healthcare/services show large, consistent drops).
- **SKIP — routing forms.** One teacher, one calendar.

### From awesome-n8n-templates (community patterns)
- **ADOPT (done earlier) — instant lead alert + auto-reply** (the single most-cloned template shape).
- **SKIP — Google Sheets as CRM.** We have a real CRM; the Sheets pattern is for people without one.

## What this round ships

1. Lead scoring wired end-to-end (AI service → CRM custom fields → kanban badge).
2. AI owner-reply drafts for every review, any rating.
3. Booking reminders workflow (24h/1h WhatsApp) with a bookings store.

Each lands with e2e checks in `mocks/run-tests-flows.js` (F12–F15), same mock-first discipline as everything else.
