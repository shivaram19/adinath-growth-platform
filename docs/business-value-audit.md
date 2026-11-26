# Business Value Audit — Every Component vs. the Expected Outcome

**Date:** 2026-11-26
**Method:** each component written for this platform is stripped down to the business value it adds to the whole, then checked against what the internet and real users expect from all-in-one CRM + social platforms for small businesses (sources cited inline).

**Expected outcome (the yardstick):** more enrollments at known cost, and knowing which strategy produced them — per the [outcome contract](../docs/superpowers/specs/2026-11-11-growth-hub-uiux-design.md) §4.

---

## 1. Integration layer (our workflows — `workflows/`)

| Component | Business value it adds | Outcome number it moves |
|---|---|---|
| `lead-captured.json` | An inquiry from any channel becomes a tracked CRM lead in <60s — no lead lost to a forgotten DM | leads captured |
| `wa-autoreply.json` | Instant first response on WhatsApp. Responding in 5 min makes contact 100× and qualification 21× more likely ([MIT/InsideSales data](https://callsetter.ai/blog/speed-to-lead)); conversion drops ~34% going from 60s to 2–5 min ([Driven Results](https://www.drivenresults.co/post/lead-response-time-statistics-2025)) | time to first response |
| `daily-digest.json` | Founder knows overnight activity at 09:00 without opening any dashboard — attention is the scarcest resource in a 1–2 person business | leads captured (attention) |
| `campaign-form-capture.json` | One sign-up simultaneously creates the marketing contact, CRM lead, nurture enrollment, and WhatsApp confirmation — zero manual data entry, full attribution from the first touch | leads captured + attribution |
| `nurture-drip.json` | Sign-ups stay warm through a 5-day sequence instead of going cold — the bridge between "joined a challenge" and "paid member" | nurture engagement |
| `content-scheduler.json` | Consistent 4-post/week presence without daily effort — inconsistent posting is a named top mistake for small businesses ([20 Minute Marketing](https://www.20minutemarketing.co.nz/blog/best-social-media-management-platforms-small-business)) | attributed touches |
| `post-attribution.json` | Every published post becomes a measurable strategy data point — this is what makes "which strategy works" answerable at all | attributed revenue |

## 2. Stock services (deployed, configured not built)

| Component | Business value it adds | Outcome number |
|---|---|---|
| Chatwoot | One inbox for WhatsApp/IG/web/email — the unified-inbox expectation users rank first in social tools ([OneUp](https://blog.oneupapp.io/best-social-media-management-tools-for-small-business/), [Launch Social Cloud](https://www.launchsocialcloud.com/top-social-media-trends-for-2025-what-small-businesses-must-watch)) | leads captured |
| Twenty CRM | Pipeline truth — every lead has a stage, nothing lives in the founder's head | deals won |
| Mautic | Segments, nurture, scoring — enterprise email marketing at ₹0 license | nurture engagement |
| Postiz | Multi-channel scheduling with UTM discipline | attributed touches |
| Metabase (Phase 3) | The retrospective view — monthly review of what performs, the habit that separates compounding businesses from busy ones | strategies learned |
| Evolution API | WhatsApp Business API access (the channel Indian customers actually use) | time to first response |
| Cal.com | Self-serve booking for 1-on-1s — removes phone-tag from the highest-margin offer | deals won |
| **The architecture itself** | Self-hosted flat VPS cost vs. per-seat/per-contact SaaS billing — the #1 complaint driving small businesses off HubSpot ([Calpir](https://www.calpir.com/blog/gohighlevel-vs-hubspot), [rakibulinux](https://www.rakibulinux.com/blogs/gohighlevel-vs-hubspot-small-business)). Value = cost does not grow with success | margin |

## 3. Growth Hub (our frontend — `hub/`)

| Component | Business value it adds | Outcome number |
|---|---|---|
| `server.js` (auth + derived API) | One login instead of six; role separation so staff never touches settings/billing | adoption |
| Today page | "What needs me now" in one glance — needs-action first, numbers second | time to first response |
| Leads Kanban | Pipeline at a glance; a lead sitting in "Lead" for days is visibly stuck | deals won |
| Lead timeline | Full context before replying (source, messages, emails) — personal replies convert, generic ones don't | deals won |
| Campaign Cockpit | Per-campaign funnel + the approval gate that keeps AI-drafted content from embarrassing the brand | nurture engagement + brand safety |
| Strategy Scoreboard | The keep/kill view — stops money and effort flowing to channels that don't convert | attributed revenue |
| **Value map** | Enforces the outcome contract: any component that stops producing value turns amber before it shows up in the bill | all six |
| Inbox / Calendar / Reports / Bookings placeholders | Adoption bridge — staff learn one navigation now, embeds swap in at VPS time with zero retraining | adoption |
| Settings + health | Integration failure is visible, never silent | reliability |
| `join.html` landing page | The actual money page — mobile-first, DPDP consent, UTM passthrough, <3s on 4G | leads captured |
| `mocks/ghost.js` + 3 test suites (59 checks) | Every flow proven before a rupee is spent on infrastructure; regressions caught in seconds | reliability of delivery |

## 4. Check against the internet & real users

What small businesses demonstrably expect (2025–26 sources) vs. our coverage:

| Market expectation | Evidence | Our coverage | Verdict |
|---|---|---|---|
| Unified inbox, real-time replies | [Launch Social Cloud](https://www.launchsocialcloud.com/top-social-media-trends-for-2025-what-small-businesses-must-watch), [OneUp](https://blog.oneupapp.io/best-social-media-management-tools-for-small-business/) | Chatwoot + Inbox page + Today needs-action | ✅ covered |
| Speed-to-lead (5-minute rule) | [CallSetter AI](https://callsetter.ai/blog/speed-to-lead), [Kubaru](https://kubaru.io/blog/speed-to-lead-statistics/) (only 0.1% of leads engaged <5 min) | Instant WA auto-reply + digest | ✅ covered — **but no response-time metric tracked yet (Gap 2)** |
| Scheduling + content calendar | [Later/OneUp roundups](https://blog.oneupapp.io/best-social-media-management-tools-for-small-business/) | Postiz + calendar page | ✅ covered |
| Analytics reviewed monthly to steer strategy | [20 Minute Marketing](https://www.20minutemarketing.co.nz/blog/best-social-media-management-platforms-small-business) | Scoreboard + value map + Metabase plan | ✅ covered (stronger than most tools — GHL's known weakness is exactly attribution depth, [idievo](https://idievo.com/post/gohighlevel-vs-hubspot-vs-zoho-crm-small-business-2026)) |
| Landing pages + funnels + forms | [Perspective](https://www.perspective.co/comparison/gohighlevel-vs-hubspot) | join.html + Mautic forms | ✅ covered |
| Booking/scheduling built in | [bestgohighlevelagency](https://bestgohighlevelagency.com/resources/gohighlevel-vs-hubspot) | Cal.com (manual until VPS) | 🟡 partial (Gap 4) |
| **Reputation / Google reviews** | GHL's differentiator for local service businesses ([bestgohighlevelagency](https://bestgohighlevelagency.com/resources/gohighlevel-vs-hubspot)) — for a *local studio*, Google reviews drive discovery | **nothing** | ❌ **gap (Gap 1)** |
| FAQ chatbot / auto-answers on social | [CreateLoop](https://thecreateloop.com/15-social-media-marketing-tips-for-small-businesses-in-2025/) | Generic auto-reply only | ❌ **gap (Gap 3)** |
| Flat pricing that doesn't punish growth | [Calpir](https://www.calpir.com/blog/gohighlevel-vs-hubspot) | Self-hosted, flat VPS | ✅ differentiator |
| Mobile-first operation | [Perspective](https://www.perspective.co/comparison/gohighlevel-vs-hubspot) ("neither platform is built for mobile-first") | Responsive hub + bottom nav | ✅ differentiator |

## 5. Gaps found — prioritized

1. **Reputation loop (highest value for a local studio).** Google Business Profile reviews drive local discovery, and no component touches them. Cheapest version: post-class WhatsApp review request workflow (n8n + Evolution) + a "reviews" card on the Today page. No new service needed.
2. **Response-time metric.** The platform *does* speed-to-lead but doesn't *measure* it. Add first-human-response timestamp to the conversations store; show median response time on Today and in the value map. This turns our biggest market claim into a number.
3. **FAQ auto-answers.** Keyword-based replies for the top 5 questions (timings, fees, location, trial class, parking) in `wa-autoreply` — cuts founder load during class hours.
4. **Booking flow.** Cal.com is a placeholder until VPS; acceptable now (manual path documented on the Bookings page) but it is the highest-margin offer's friction point.

## 6. Watchlist — components whose value depends on execution

- **Metabase / Reports** — zero value until deployed and the first monthly retrospective actually happens. Value is a habit, not software.
- **Nurture drip content** — the workflow is verified, but it sends placeholder email ids; real day-by-day content is a VPS-time task and determines whether nurture converts.
- **AI-drafted posts** — the approval gate protects the brand; if drafts are never reviewed, the scheduler produces noise. The cockpit shows this.

**Bottom line:** every written component maps to at least one outcome number — nothing is dead weight today. Four market expectations are gaps or partials; Gap 1 (reviews) and Gap 2 (response-time metric) are cheap, high-leverage additions before January.
