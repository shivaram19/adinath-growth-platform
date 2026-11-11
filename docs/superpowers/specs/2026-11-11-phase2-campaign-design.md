# Phase 2: Reach — January Campaign Functional Requirements

**Date:** 2026-11-11
**Parent spec:** `2026-11-11-adinath-growth-platform-design.md` §5 Phase 2
**Campaign (assumed defaults, correctable):** "New Year, New You" — 21-day breathwork challenge as the resolution hook with early-bird membership pricing. Organic only. AI-drafted + founder-approved content. Audience built from zero.

## Campaign shape

Landing-page form ("Join the 21-Day Challenge") → contact in Mautic → welcome message → 5-day nurture sequence → enrollment into challenge → upsell to regular classes. Social posts (4/week, IG+FB) carry UTM links into the same form so every sign-up is attributable to a post.

## Functional requirements (each with an end-to-end working check)

| ID | Requirement | End-to-end check |
|---|---|---|
| FR-1 | Campaign form submission creates/updates a **Mautic contact** tagged with the campaign | `npm run simulate2`: form submit → contact exists in Mautic store with `new-year-2027` tag |
| FR-2 | Form submission creates a **person in Twenty** with Lead Source `campaign` + Campaign `new-year-2027` | person in CRM store with both custom fields |
| FR-3 | New campaign lead receives an **instant WhatsApp confirmation** | Evolution outbox contains confirmation addressed to the lead |
| FR-4 | Contact is **enrolled in the Mautic nurture campaign** (id 2) | campaign membership record exists |
| FR-5 | **Nurture drip**: daily 08:00 IST, next nurture email sent to each campaign member | after triggering `test-nurture`, Mautic email outbox has one email per member |
| FR-6 | **Weekly content scheduling** (Sun 18:00 IST): 4 posts scheduled across Instagram + Facebook with UTM-tagged links | Postiz store holds 4 scheduled posts, each with both channels and `utm_campaign=new-year-2027` in content |
| FR-7 | **Publish attribution**: when Postiz publishes a post, its UTM campaign is recorded as an attribution touch | attribution store has a touch with correct campaign + source |
| FR-8 | All flows run in **mock mode without Docker** and the same workflow JSON deploys to the VPS unchanged | `simulate2` passes 100% against ghost mocks |

## Architecture (same DDD split as Phase 1)

- **Marketing domain (Mautic)** — contacts, segments, nurture campaign, emails. Mocked surface in ghost: `POST /api/contacts/new`, `POST /api/campaigns/:id/contact/:cid/add`, `GET /api/campaigns/:id/members`, `POST /api/emails/:eid/send/contact/:cid`.
- **Publishing domain (Postiz)** — channels, scheduled posts. Mocked surface: `GET /public/v1/channels`, `POST /public/v1/posts` (+ publish simulator that fires the real webhook shape).
- **Attribution (our store until Metabase in Phase 3)** — `POST /attribution` records {source, campaign, publishedAt}; Phase 3 queries join these with Twenty deals won.
- **Integration layer (n8n, our code)** — 4 new workflows: `campaign-form-capture`, `nurture-drip`, `content-scheduler`, `post-attribution`.

## Workflows (production-shaped; mocks emulate the real API surfaces)

1. **campaign-form-capture** (webhook `campaign-form`): normalize Mautic form payload → create Mautic contact → enroll in campaign 2 → create person in Twenty (source=campaign, campaign tag) → WhatsApp confirmation via Evolution.
2. **nurture-drip** (schedule `0 8 * * *` Asia/Kolkata + test webhook `test-nurture`): GET campaign members → send each the nurture email via Mautic.
3. **content-scheduler** (schedule `0 18 * * 0` + test webhook `test-content`): build 4 weekly posts with UTM links → schedule each in Postiz for Instagram + Facebook.
4. **post-attribution** (webhook `post-published`): on Postiz publish webhook, extract UTM campaign → record attribution touch.

## Non-goals for Phase 2 (YAGNI)

- No Meta ads integration (organic only)
- No Instagram DM automation (deferred per Phase 1, Meta approval)
- No Metabase dashboard (Phase 3)
- No Cal.com booking flow yet (1-on-1 sessions keep the manual path)
