# Segment dialects — design languages, blended per audience

The variations experiment ([content/variations](../content/variations/)) proved
the doctrine survives any skin. The dialects go one step further: they *blend*
the design languages into segment-specific voices, so each of the four
audience segments ([audience-personas](audience-personas.md)) meets the same
brand in its own light.

Two research anchors:

- **Distinctive assets stay fixed** (Jenni Romaniuk, Ehrenberg-Bass): the
  skeleton — light cream, Playfair + Inter, kicker → focal → lead → footer,
  the Panathur Road footer — never changes. Recognition compounds.
- **Mental availability is segment-specific** (Byron Sharp): what differs is
  the accent, the warmth, the geometry — the things that make a post feel
  addressed to *you* before a word is read.

## The blend matrix

| Dialect | Segment | Blended from | What moves |
|---|---|---|---|
| **S1 corridor** | tech-corridor workers | brand × bento (structure) × cosmic (teal depth, restrained to a glow) | teal accent, tighter 28px radius, cooler cream `#FDFAF3` |
| **S2 nest** | gated-community families | brand × cafe (warmth, hospitality) | rust accent, generous 48px radius, warm cream `#FBF3E6` |
| **S3 newcomer** | migrants new to the city | brand × cafe (welcome) × cosmic (dawn-gradient warmth) | deep-saffron accent, 40px radius, dawn veil |
| **S4 wise** | health-anxious 40+ | brand × accessibility-first — *the wisest design language is clarity* | +15% type scale, 0.92 card opacity, nothing decorative |

Brutalism contributes nothing to the *segment* dialects — it shouts, and the
voice sits beside (I8). But the blend atlas (`content/variations/blends/`)
goes one step further than exclusion: every language from the variations —
cafe, bento, cosmic, **and brutalism** — is blended into the brand with the
same 4-7-8 copy and the same photo. Brutalism tamed keeps its honest
structure (3px rust frame, square corners, no shadow) and loses only its
shout. The lesson: a design language's *signature* can always be kept; it is
only its *volume* that must obey the voice.

Every accent passes WCAG AA on its dialect's cream (teal 8.2:1, rust 8.6:1,
deep saffron 4.8:1); the light-is-essential law holds in all four — there is
still no dark token anywhere in the system.

## Where it lives

- `content/lib/segment-themes.js` — the four dialects as tokens + copy,
  each with its blend provenance in-line
- `content/segments/build-segments.js` — renders one blended hook slide per
  segment through the studio (outside `content/posts/`, so the rotation
  validator ignores it — same pattern as the variations)
- `content/segments/<id>/hook.png` — the rendered atlas, shown on the
  showcase site

Voice check on the segment copy: every hook is an invitation, none
manufactures a problem (Schwartz — channel existing desire), none uses
urgency or exclamation. S4's "Your knees have opinions. We listen to them."
is the sitting-beside voice at its purest: the reader is never broken, the
body is never the enemy.
