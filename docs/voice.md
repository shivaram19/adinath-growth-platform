# The voice that sits beside you — Adinath's boundless register

*Words are bounded. Presence is not. A poster shouts across a room; a teacher sits down beside you. The Sanskrit word for the highest teaching — **Upanishad** — literally means "sitting down near" ([Encyclopaedia Britannica](https://www.britannica.com/topic/Upanishad)). Our studio is named for the first teacher. So our content does not broadcast at audiences; it sits beside one person and speaks quietly. This doc is that voice, codified — and mechanically enforced where possible.*

## The root rule — words are facts; interpretations branch from one root

Everything in this doctrine stands on one axiom: **words are facts, and every interpretation grows out of that one fact or belief.** A post is not a collection of messages — it is *one* root (a verifiable fact, or a declared belief) and every sentence, slide, and image in it is a branch interpreting that root. If a line cannot be traced back to the root, it is drift — decoration wearing the costume of content. If two lines interpret the root in incompatible directions, that is the contradiction the coherence contract exists to catch.

So every post declares its root in `meta.json` before a word is written:

- **type: fact** — verifiable, and it carries a source (the same citation rule as the value map: study, survey, or explicitly internal). Example: *"Slow, long-exhale breathing reduces self-reported stress"* — [Fincham et al. 2023, *Scientific Reports*](https://www.nature.com/articles/s41598-022-27247-y).
- **type: belief** — held, stated honestly as belief, never dressed as fact. Example: *"People stay where they are expected."*

The branches then do their work: the rings diagram interprets the breathwork fact *spatially*; "before the big demo" interprets it *situationaly*; the CTA interprets it *temporally* ("tonight"). One root, many faithful branches — that is why the posts feel whole, and why nothing in them argues with anything else.

**Mechanical enforcement (V7):** every post's `meta.json` must declare `rootFact: { text, type: fact|belief, source }`. The branching itself is editorial — reviewed against this rule before shipping, same discipline as the voice rules.

## The seven rules of the sitting-beside voice

1. **One person, never an audience.** Write to *you* — singular, specific, present. Never "everyone", "guys", "folks", or "yogis". A crowd cannot feel accompanied.
2. **Questions and invitations, not commands.** "Would you like to try?" moves a mind; "Join now!" cornered it. The reader always keeps the door handle.
3. **No exclamation marks. Ever.** Excitement performed at someone is distance. Warmth is quiet. (Mechanically enforced — V6.)
4. **No urgency theater.** No "hurry", "last chance", "don't miss out", "limited seats". Scarcity we practice is real (a batch has a real size); pressure we never perform. (Mechanically enforced — V6.)
5. **Name the feeling before the fix.** Sit in their Tuesday-evening loneliness for one sentence before offering anything. Being understood is the message; the tip is the souvenir. (Rogers — unconditional positive regard; see [creative-lineage](creative-lineage.md) §5.)
6. **The reader is never broken.** Nothing to fix, nothing lacking — only something to return to. "Your breath is already there" lands; "fix your stress" does not. (Frankl; Desikachar's quiet, dogma-free teaching.)
7. **Silence is a design element.** Fewer words, more space. A slide that says one true thing in nine words outperforms one that explains in ninety. The whitespace in `slide-kit` is the pause between sentences. (Rams — less, but better; [design-perception](design-perception.md).)

## Before → after

| Bounded (broadcast) | Boundless (beside) |
|---|---|
| "Join our 21-Day Challenge NOW!" | "If you're ready for a slower morning, we'll be here at 6." |
| "STRESS? We've got the cure!" | "Some nights the mind won't switch off. Ours too. Here's what helps ours." |
| "Everyone is welcome!!" | "Whoever you are, whatever you carry — there's a mat with your name on it." |
| "Don't miss this limited offer" | "The early-bird price ends on the 15th — after that it's the regular price, and the door stays open." |

## How it composes with the rest of the system

- **Strategy says *what* a post is for** ([content-rotation](content-rotation.md)); **the voice says *how it leans in***. R3 community is where the voice matters most — belonging cannot be shouted.
- **The visual silence matches the verbal silence** — one focal element, generous negative space ([design-perception](design-perception.md) §pipeline). A loud slide cannot carry a quiet sentence.
- **Mechanical enforcement:** `content/validate-rotation.js` V6 rejects exclamation marks and urgency-theater words in any caption. Rules 1, 2, 5, 6, 7 are editorial — checked against this doc before any post ships, same discipline as the coherence contract.

## The poet's register — how one lover's words reach every reader

A poet writes to *one* beloved, yet everyone reading feels spoken to. That is not magic; it is craft, and craft can be practiced. The mechanics:

1. **The particular is the universal.** "Dinner alone on a Tuesday" reaches more people than "loneliness in modern cities" — every reader substitutes their own Tuesday. Carl Rogers said it plainly: *what is most personal is most universal*. Specificity is the door; every reader walks through it carrying their own life.
2. **Direct address.** The poem speaks to "you" — apostrophe, the oldest device in the lyric tradition. The reader does not observe a conversation; they are *in* it.
3. **Breath is the meter.** Line breaks and short sentences are where the reader inhales. Prose that forgets breath cannot be felt; it can only be understood. (This is why slide text is set in short lines — typography as stanza.)
4. **The unsaid carries the weight.** Restraint — the iceberg, the pause, the trailing image. What the poem withholds, the reader supplies from their own heart, and what a reader supplies themselves they believe completely. Keats called the capacity to dwell in this openness *negative capability*.
5. **The body before the idea.** Feelings arrive through the senses — streetlight, steam, the cold side of the mat — never through abstractions. The nervous system trusts what it can picture.
6. **Love is the subject even when it isn't.** The great devotional poets wrote to the beloved and the divine in the same breath, so the reader cannot tell which they are receiving — and receive both. Our version: the studio's affection for the *person*, not the *customer*.

### The lineage we practice from

| Poet | What they proved | What we take |
|---|---|---|
| **Kabir** (15th c., vernacular couplets) | The deepest truth in the plainest spoken words — the weaver's shop, the clay pot | Everyday objects carry the whole message; no Sanskrit required |
| **Mirabai** (16th c., bhakti songs) | Love songs in the street-language that entire regions still sing | Devotion belongs to everyone, not to the learned |
| **Kalidasa** (*Meghaduta*, ~5th c. — a separated lover entrusts his message to a passing cloud, [Britannica](https://www.britannica.com/topic/Meghaduta)) | A message travels when it is entrusted with tenderness to something the beloved already knows | Our posts are messengers on the reader's own road — the signal, the streetlight, the 8:40 commute |
| **Rumi** (13th c., Masnavi) | One lover's address, seven centuries of readers feeling individually spoken to | Speak to the one; the many will recognize themselves |
| **Mirza Ghalib** (19th c., ghazal) | The beloved is never described, only *addressed* — and every listener supplies their own beloved | Never describe our "ideal member"; address the reader directly and let them arrive |
| **Rabindranath Tagore** (*Gitanjali*; [Nobel Prize in Literature 1913](https://www.nobelprize.org/prizes/literature/1913/tagore/facts/)) | Intimate address to the divine that the whole world read as love poetry — in translation | Intimacy survives translation; our multilingual lines carry feeling, not just words |
| **Rainer Maria Rilke** (*Letters to a Young Poet*, 1929) | Counsel that feels like being held: "love consists of this: two solitudes that meet and protect and greet each other" | How to advise without instructing — the tone of every nurture email |
| **Mary Oliver** (*Upstream*, 2016 — "attention is the beginning of devotion") | Devotion is attention paid, patiently, to the ordinary | We love our reader by paying attention to their actual day — the signal, the elevator rush, the 11pm ceiling |

### Before → after (the poet's test)

| Bounded (advertising) | Poetic (addressed) |
|---|---|
| "Conveniently located near ORR!" | "You pass us every morning. The same streetlight counts you to work." |
| "Join our community today" | "Someone here will learn your name, and then say it back to you at 6am." |
| "Book your trial class now" | "When the light turns red, remember us. We are five minutes from everything you already do." |
