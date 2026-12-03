# Content rotation — one strategy leads, the rest follow, nothing contradicts

*The problem with "post every day": ten posts with ten angles cancel each other out. The fix is a rotation: each post carries **exactly one strategy**, strategies cycle in a fixed order, and a coherence contract makes contradiction structurally impossible. Machine-readable source of truth: [`content/strategies.json`](../content/strategies.json).*

## The six strategies (rotation order)

Derived from [audience-personas](audience-personas.md) (who we're attracting) and [creative-lineage](creative-lineage.md) (which validated principle powers each angle).

| # | Strategy | Segment | Lineage | Post says |
|---|---|---|---|---|
| R1 | Evidence you can feel tonight | S1 tech workers | Desikachar, Cialdini reciprocity, Fogg | A free tonight-win with the science on the slide |
| R2 | Nobody is too stiff for yoga | S1+S4 beginners | Iyengar, Krishnamacharya | Your disqualifier is the reason to come |
| R3 | Your 6am people | S3 migrants | Godin, Rogers | Belonging as the product |
| R4 | Five minutes from your desk | S2 families, S1 commuters | Thaler/Sunstein, Polak | Local anchors, zero commute friction |
| R5 | Members star in the story | all | Campbell, Cialdini, Luca | Real journeys, struggle shown honestly |
| R6 | Become someone who shows up | challenge participants | Fogg, Clear, Frankl | Identity over motivation |

## The rules

1. **One strategy per post.** Declared in the post's `meta.json`. A post that tries to do R1+R4 does neither.
2. **Rotate in order.** R1 → R2 → … → R6 → R1. Adjacent posts never repeat; over a cycle every segment hears from us once. (3 posts/week = full cycle every 2 weeks.)
3. **Coherence contract** (from `strategies.json`, enforced editorially; I5/I7 enforced mechanically by the validator):
   - **I1 science-first** — no mystical outcomes stated as fact; heritage is story, not mechanism
   - **I2 faith-neutral** — "all faiths welcome" is never contradicted
   - **I3 beginner-default** — no post implies prerequisites
   - **I4 one offer** — only the 21-Day New Year Challenge; name, terms, and price mentions identical everywhere and matching the FAQ auto-replies
   - **I5 one strategy, rotated** — mechanically checked
   - **I6 brand** — palette, Playfair/Inter, Panathur Road footer
   - **I7 attribution** — every post carries the `utm_campaign=new-year-2027` link
4. **Banned claims** (mechanically checked): miracle, guaranteed, cure, instantly, "detox your", "no effort".

## Where each post stands

| Post | Strategy | Status |
|---|---|---|
| `2026-12-01-478-breathing` | **R1** science-breathwork (the opener — user-directed) | shipped, exported, attributed |
| `2026-12-01-too-stiff-for-yoga` | **R2** accessibility | shipped, exported, attributed |
| `2026-12-01-new-to-this-city` | **R3** community — first post fully in the sitting-beside voice ([voice](voice.md)) | shipped, exported, attributed |
| `2026-12-01-the-road-you-travel` | **R4** local-life — poet's register: the reader's commute as the beloved's road (Kalidasa's messenger method) | shipped, exported, attributed |
| `2026-12-03-the-ones-who-came` | **R5** social-proof — Campbell inverted: reader is hero, members are mentors; real Google reviews referenced, no quote fabricated | shipped, exported, attributed |
| `2026-12-03-someone-who-shows-up` | **R6** habit-identity — Clear's votes, Fogg's anchor + celebrate, Frankl's space; each researcher named on-slide | shipped, exported, attributed |
| `2026-12-03-expectation-vs-reality` | **R1** (cycle 2) science-breathwork — first trend-radar deployment ([trend-radar](trend-radar.md)): the expectation-vs-reality split carrying the opener's root fact as the honest week-one story | shipped, exported, attributed |

The first full cycle R1 → R6 is complete; cycle 2 has begun. Trend formats ride the same rotation (rules T1–T5 in [trend-radar](trend-radar.md)). Next up: **R2 accessibility** — candidate: the expectation-vs-reality treatment of "too stiff" (the honest first-class story), or a POV format for R4.

## Running the check

```
npm run validate:content
```

`content/validate-rotation.js` verifies: every post folder has `meta.json` with a valid strategy; the sequence follows the rotation from R1 with no repeats; every caption carries the campaign UTM link and the exact offer name; no banned claims. It's wired into `npm run simulate:all` so a contradicting post fails the same gate as a broken workflow.
