# Design perception — see → read → perceive

*People see and hear, then perceive. The design's first job is to win the eye before a single word is read; the second is to make reading feel effortless; only then does the message land. This doc is the rulebook; [`content/lib/slide-kit.js`](../content/lib/slide-kit.js) is its enforcement.*

## The pipeline, and what each stage demands

**1. SEE (attention, ~50–500ms).** Attention is captured pre-attentively — by size, contrast, and shape, not by words. Research on visual search shows a small set of attributes (color, size, orientation, motion) guides the first fixation before conscious reading begins ([Wolfe & Horowitz 2004, *Vision Research*](https://www.sciencedirect.com/science/article/pii/S0042698904002905)). So every slide has **exactly one focal element** — the largest visual mass — placed to win that first fixation. Two focal elements = zero focal elements.

**2. READ (comprehension, 2–5s).** Once hooked, the eye follows a path. We fix it: **kicker** (top-left, orienting: "what is this?") → **focal** (the hook) → **body** (≤ ~30 words, generous leading) → **footer** (brand anchor, always the same place). Alignment to a strict grid is what makes this path feel effortless — order is a form of respect for the reader ([Müller-Brockmann, *Grid Systems*, 1981](https://docs.creative-lineage.md)). Big numerals and arrows act as saccade anchors: the eye lands on the shape, then reads the sentence beside it.

**3. PERCEIVE (meaning, after the swipe).** What remains is not the words but the felt impression: *this studio explains things honestly and welcomes people like me*. That is Norman's visceral→behavioral→reflective ladder ([*Emotional Design*, 2004](https://docs.creative-lineage.md)) — and it's why evidence boxes and "all faiths welcome" lines are design elements, not footnotes.

## Shape before text

The clearest example is the 4-7-8 slide: three concentric rings sized 4:7:8 teach the breathing ratio **before a single word is read** — the text beside them only confirms what the shape already said. Every future diagram follows the same rule: if the visual needs the caption to make sense, the visual failed.

## Contrast is law (the honest audit)

Measured against WCAG on our cream `#FFFBF5`:

| Color | Ratio | Verdict |
|---|---|---|
| rust `#7C2D12` | ≈8.6:1 | AAA — headlines, body emphasis |
| teal `#134E4A` | ≈8.2:1 | AAA — body text |
| saffron `#F59E0B` | ≈2.2:1 | **fails even large-text AA** — decoration only, never text |
| deep saffron `#B45309` | ≈4.8:1 | AA — the text-safe saffron (kickers, accents) |

The original kicker used bright saffron on cream — illegible to low-vision readers and weak on phone screens in daylight. `slide-kit` makes the mistake impossible: text-safe saffron is the default, bright saffron survives only in rings, arrows, and borders.

## Photography: the transparent-layer rule

A photo may carry a slide's mood — it is the pattern interrupt that stops
the scroll ([instagram-attention](instagram-attention.md)) — but text never
sits on bare photography. The stack is always:

1. **Photo** — full-bleed, `object-fit: cover`, sets the feeling
   pre-attentively (Kahneman's System 1 meets the image before a word).
2. **Veil** — a transparent layer of brand cream `rgba(255,251,245,α)`,
   α ≈ 0.80 on hook slides, 0.88 on closing slides. The veil keeps the
   palette unmistakably ours and restores the WCAG contrast law above: the
   text colors were audited against cream, so they are audited against
   photo-plus-veil too, by construction.
3. **Text** — the same fixed reading path as every other slide.

Implemented as `wrapPhoto(photo, veil, inner)` in `slide-kit`; photos live in
`content/assets/photos/` with provenance in its `CREDITS.md`. Hook and
closing slides get the photo treatment; step and evidence slides stay on
clean cream — readability is what makes them save-worthy reference cards.

## Where it lives

- `content/lib/slide-kit.js` — tokens + components (`focal`, `kicker`, `breathRings`, `stepRow`, `arrowRow`, `callout`, `ctaButton`); every post's `build.js` composes from it, so the rules hold by construction
- `content/posts/*/build.js` — the two shipped posts, refactored onto the kit
- Lineage anchors: Norman (visceral level), Müller-Brockmann (grid), Tufte (evidence density), Wolfe & Horowitz (pre-attentive attention) — see [creative-lineage](creative-lineage.md) §3
