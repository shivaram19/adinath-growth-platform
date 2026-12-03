# Instagram attention — what the platform rewards, and how we earn it

The sitting-beside voice decides *how* we speak. This document decides *where
the words must land* so a stranger mid-scroll ever hears them. Every rule
below is labeled by the strength of its evidence, and every rule that can be
checked by a machine is checked by `content/validate-rotation.js` (V8).

Honesty labels: **[CONFIRMED]** = stated by Instagram/Meta directly.
**[REPORTED]** = third-party analysis of platform data. **[PRACTITIONER]** =
widely-repeated craft guidance, directionally reliable, not peer-reviewed.

## The branding team behind the rules

Every rule in this document is owned by a named marketing or branding thinker
whose work was tested, measured, or researched — not invented here. They are
lined up one by one; each row names the person, the research behind them, and
the exact artifact or validator rule they own in this repository.

| # | Individual | Research / source | Principle | What they own here |
|---|---|---|---|---|
| 1 | **Byron Sharp** | *How Brands Grow* (2010) — 30+ years of Ehrenberg-Bass Institute empirical data | Growth comes from **mental availability** (be thought of) × **physical availability** (be easy to buy); consistency of distinctive assets beats creativity | I6 brand contract (cream/rust/teal, Playfair+Inter, footer) never varies across posts; "Panathur Road" footer = physical availability |
| 2 | **Jenni Romaniuk** | *Building Distinctive Brand Assets* (2018), Ehrenberg-Bass | An asset works when it is **unique + famous**; measure asset strength, don't assume it | The fixed slide-kit layout (kicker → focal → body → footer) is our recognizable grid — same skeleton, rotating skin |
| 3 | **Karen Nelson-Field** | *The Attention Economy* (2023); *Viral Marketing: The Science of Sharing* (2013) — eye-tracking + share-behavior studies | **Attention, not impressions, predicts outcomes**; content is shared when it makes the sender look good to one specific person | The sends-per-reach doctrine: R3/R5 posts are written to be forwarded to one friend, not broadcast |
| 4 | **David Ogilvy** | *Confessions of an Advertising Man* (1963); Ogilvy research: "on the average, five times as many people read the headline as read the body copy" | The headline carries the promise; if it fails, nothing else is read | **V8a** — every post declares its hook in `meta.json`, max 12 words |
| 5 | **John Caples** | *Tested Advertising Methods* (1932, 5th ed.) — decades of split-run headline tests | Winning headlines offer **self-interest + specificity + news**; test, never guess | Hook craft: "Mind racing at 11pm?" (self-interest, specific moment) beats "Join yoga classes" (generic) |
| 6 | **Eugene Schwartz** | *Breakthrough Advertising* (1966) | Copy cannot create desire — it **channels existing desire**; match the reader's awareness level | Hooks meet the reader where they already hurt (11pm mind, stiff back, new city) — never manufacture a problem |
| 7 | **Claude Hopkins** | *Scientific Advertising* (1923) — the original measured-advertising text | Advertising is **salesmanship, tested**; what isn't measured is opinion | The whole loop: `validate-rotation.js` before publishing, Insights (watch time, likes/reach, sends/reach, saves) after |
| 8 | **Les Binet & Peter Field** | *The Long and the Short of It* (IPA, 2013) — 996 IPA effectiveness cases | Long-term brand building (~60%) must balance short-term activation (~40%) | The rotation balances brand posts (R3 community, R4 local life) with activation posts (R1 challenge CTA) — neither eats the other |
| 9 | **Daniel Kahneman** | *Thinking, Fast and Slow* (2011) — Nobel-winning research on System 1 | The scroll is **System 1**: fast, visual, pre-verbal; the decision to stop happens before a word is read | Shape-before-text in docs/design-perception.md — the eye lands on one focal shape, then reads |
| 10 | **Seth Godin** | *Permission Marketing* (1999); *Tribes* (2008) | Marketing is a **permission** you earn and renew; tribes form around belonging, not broadcasting | R3 "Your 6am people"; the sitting-beside voice itself (docs/voice.md) |

The platform-side counterpart to this team is **Adam Mosseri** (Instagram),
whose confirmed ranking signals open this document. The team supplies the
research; Mosseri supplies the arena.


## The three signals that decide reach [CONFIRMED]

Adam Mosseri, January 2025: *"The top three signals that matter most for
ranking are watch time, likes and sends."* He told creators to track
**average watch time, likes per reach, and sends per reach**. Likes weigh
more for reaching followers; **sends weigh more for reaching non-followers** —
and non-followers are the entire point of a studio's Instagram.
([Social Media Today, 2025-01-13](https://www.socialmediatoday.com/news/instagram-shares-insights-into-its-algorithm-for-2025/); summary:
[Torro Media](https://torro.io/blog/instagram-algorithm-2025-explained))

What each signal means for a yoga studio:

| Signal | What it measures | How Adinath earns it |
|---|---|---|
| Watch time | Seconds a person stays with the post | One focal element per slide; the eye lands, then reads (docs/design-perception.md). Every swipe is a fresh micro-commitment — a 5-slide carousel earns ~5× the dwell of a single image. |
| Likes per reach | Followers approving | The sitting-beside voice — people like what feels like it was said to them, not at them. |
| Sends per reach | Someone forwarding the post to *one specific person* | Write posts a person would send to a friend: "New to this city?" is a message you send to the colleague who just moved. R3 and R5 exist for this signal. |

## The re-serve mechanic — slide 2 is a second cover [REPORTED]

When a viewer skips a carousel, Instagram can re-serve it later *starting
from a slide they never saw*. Some people will meet the post at slide 2
without ever seeing slide 1. So slide 2 may never be "let's dive in" — it
must re-orient a cold reader on its own: its own shape, its own statement,
no dangling reference to slide 1.
([BeyondBeings carousel anatomy](https://beyondbeings.com/blog/how-to-make-a-viral-instagram-carousel))

**Our rule:** every slide passes the *cold-reader test* — readable by
someone who starts there. The fixed reading path (kicker → focal → body →
footer) exists partly for this.

## Slide count and saves [REPORTED]

5–7 slide carousels generate **3.4× more saves and 2.1× more shares** than
static images (Sprout Social data, summarized by
[Sydium](https://sydium.com/blog/instagram-carousel-strategy)); carousels
hold attention ~8.7s vs 2–4s for a static image
([Mental Momentum Research](https://research.mental-momentum.ai/r/how-do-instagram-tiktok-rank-content-1yd0nn)).
Saves are the strongest *quality* signal — a save says "I will need this
again."

**Our rule:** 4–10 slides, one idea per slide. Step slides (the 4-7-8
count, the first-class checklist) are designed as *reference cards* — the
save-worthy unit. Enforced: V8c.

## The hook slide [PRACTITIONER]

The first slide carries the post. Craft guidance converges on: a headline of
**5–8 words** (up to ~12 tolerable), a clear content promise, and a visual
pattern interrupt — high contrast, one focal shape — that stops the scroll
in well under a second.
([Futuristic Marketing carousel guide](https://futuristicmarketingservices.com/Blogs/graphic-designing/instagram-carousel-design-guide/),
[BrandMethod content system](https://brandmethod.co/website/contenthub/))

**Our rule:** every post declares its hook in `meta.json` (`hook` field);
the validator fails any hook over 12 words. Enforced: V8a.

## The caption's first 125 characters [CONFIRMED — platform behavior]

Instagram truncates captions behind "… more" after roughly the first 125
characters. Everything before the fold must carry the hook — the promise,
the feeling, or the question. Hashtags and links live below the fold where
they belong.
([Lobehub carousel skill caption template](https://lobehub.com/ko/skills/ndpvt-web-world-class-carousel))

**Our rule:** the caption's first line must stand alone as a hook and fit
in 125 characters. Enforced: V8b.

## Watermarks [CONFIRMED]

Mosseri's standing rules for recommendation eligibility: no visible
third-party watermarks (no reposted TikToks), original content, audio where
relevant. Our carousels are rendered from our own slide-kit — original by
construction.

## Slide count, progress dots, and light

**Slide count is an attention-span budget.** The 5–7 slide sweet spot
([REPORTED], above) exists because every swipe costs a unit of attention —
attention is a depleting resource, not a tap ([PRACTITIONER], Nelson-Field's
attention research frames it as seconds earned, not impressions bought). Our
posts ship at 5 slides: hook, teach, prove, situate, invite. Each slide must
repay its swipe.

**Progress dots make the budget visible.** A reader who can see how many
slides remain swipes further — the goal-gradient effect: effort accelerates
as the goal nears (Hull 1932, *The Goal-Gradient Hypothesis*; replicated in
loyalty-program research, Kivetz, Urminsky & Zheng 2006). Every slide
carries the dot pill (active slide elongated in deep saffron on a
translucent cream pill), stamped mechanically by `withProgress()` in
slide-kit — no post can forget it.

**Light is essential.** The feed is a dim, noisy place; a light frame is
both the pattern interrupt and the brand: morning-light cream, never dark
mode. Dark scrims shout across the room; a light veil sits beside. This is
also why the pill, the cards, and the veils are all translucent *cream* —
the light stays even when a photo runs underneath. Enforced by palette: the
slide-kit has no dark background token at all.

## How attention serves the doctrine, not the reverse

Attention is the door, not the room. The rotation (R1→R6) decides *what*
each post must accomplish for the business; this document only decides how
the post survives the first second so the strategy gets its chance. A post
that stops the scroll and then shouts has won nothing — I8 (the
sitting-beside voice) still governs every word after the stop.

The loop: **stop** (hook, contrast, one focal shape) → **stay** (one idea
per slide, cold-reader slides) → **keep** (save-worthy reference card) →
**send** (a post worth forwarding to one person) → **walk in** (the one
offer, the UTM link). Every stage is measured in Insights: average watch
time, likes per reach, sends per reach, saves.
