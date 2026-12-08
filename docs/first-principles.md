# First Principles — Feynman-Style Answers to the Questions Underneath the Operator Studio

Each answer follows the Feynman discipline: the simplest mechanism that explains the
phenomenon, an analogy a smart non-specialist follows, and the falsification test — *what
would the world look like if this were false*. Internet sources are linked inline.
Companion to `docs/research-backed-fundamentals.md`.

---

## 1. What is a plugin, fundamentally?

**Mechanism.** A plugin is a *contract that lets someone else's code extend your system
without being able to wreck it.* The host exposes a small, fixed set of operations (the
API); the plugin declares what it needs (the manifest); and the host runs the plugin
isolated from its own guts. Figma's engineers describe the two ingredients: a **sandbox**
(minimal JS environment, no host internals) and a **narrow API** (only document operations
the host chooses to expose). The OpenWOP RFC codifies the rule as normative: loading
third-party UI in-process is a MUST NOT, or "extensible UI" becomes "arbitrary code
execution with the host's full privileges." ([Figma: how we built the plugin system](https://www.figma.com/blog/how-we-built-the-figma-plugin-system/), [how plugins run](https://developers.figma.com/docs/plugins/how-plugins-run/), [RFC 0117](https://openwop.dev/rfcs/0117-frontend-plugin-packs.html))

**Analogy.** An electrical socket. The wall doesn't care what appliance you plug in; the
appliance can't rewire the house. The socket's shape *is* the contract.

**Falsification.** If plugins ran with the host's full privileges, one bad plugin would be
indistinguishable from a compromised host — every extension would be a security audit of
someone else's code. The existence of thriving plugin ecosystems (Figma, VS Code) shows
the contract works; the contracts exist because the alternative failed.

**In our studio.** `plugins/<id>/plugin.json` is the socket shape; the capability allowlist
(`system-prompt-fragment`, `slash-commands`, `style-preset`) is the three prongs. We run
contract-level enforcement because all plugins are in-house — the wall and the appliances
are ours.

---

## 2. Why does retrieval beat memory?

**Mechanism.** A language model's memory is *frozen into its weights at training time*. It
cannot know what happened after, cannot show you where an answer came from, and cannot be
corrected without retraining. Retrieval-Augmented Generation (Lewis et al., NeurIPS 2020)
splits the job: a **retriever** finds relevant documents at query time, a **generator**
conditions on them. Knowledge becomes *external, inspectable, and updatable* — you change
the index, not the weights. The paper reports generated text that is "more specific,
diverse and factual." ([arXiv:2005.11401](https://arxiv.org/abs/2005.11401), [NeurIPS proceedings](https://proceedings.neurips.cc/paper/2020/file/6b493230205f780e1bc26945df7481e5-Paper.pdf))

**Analogy.** Closed-book exam vs. open-book exam. Even a brilliant student will hallucinate
dates under closed-book conditions; hand them the reference shelf and citations appear.

**Falsification.** If parametric memory were sufficient, models would not hallucinate
stale or untrained facts, and "update the knowledge base" would not require an entire
retraining industry. Both are observably false.

**In our studio.** Brand voice, personas, and rotation strategies live in files and get
*retrieved* into the prompt — the model answers from Adinath's governed shelf, not from
generic memory. (Phase 2 of the build.)

---

## 3. Why do prompts steer a model at all?

**Mechanism.** A language model is, at bottom, a probability machine: *P(next token |
everything so far)*. The prompt is "everything so far." Changing the prompt changes the
conditional distribution of what comes next — no weight updates needed. Brown et al.'s
GPT-3 paper (2020) showed the scaling consequence: put a handful of worked examples in
the prompt ("few-shot in-context learning") and task performance jumps, with the zero-shot
to few-shot gap *widening* as models grow. The prompt is not a suggestion to the model; it
*is* the conditioning context. ([QRS post-training guide on ICL](https://qrsntu.org/learn/post-training/guide/), [GPT-3 overview](https://mbrenndoerfer.com/writing/gpt-3-scale-few-shot-in-context/gpt-3-scale-few-shot-learning-and-in-context-adaptation), [few-shot prompting guide](https://www.promptingguide.ai/techniques/fewshot))

**Analogy.** A brilliant improvisational actor. Give them "you're a calm, senior yoga
teacher; banned words: amazing, hack" and the next hour of performance is steered — the
skill was always there; the setting selects it.

**Falsification.** If prompts didn't matter, zero-shot and few-shot performance would be
identical. They are measurably different across nearly every task tested since 2020 —
that difference *is* the phenomenon.

**In our studio.** Every enabled marketing pack appends its rules to the conditioning
context — that's why Task 4's smoke test is *behavioral* (the model must name an
R-strategy), not a string search.

---

## 4. What is a brand, fundamentally?

**Mechanism.** A brand is a *memory structure in buyers' minds* — nothing more, nothing
less. Ehrenberg-Bass Institute research (Sharp, *How Brands Grow*, 2010; Romaniuk,
*Building Distinctive Brand Assets*, 2018) shows brands grow by being *mentally available*:
easy to notice and easy to recall in a buying situation. And memory obeys Ebbinghaus
(1885): unrehearsed memory decays fast, and **each well-timed re-exposure flattens the
forgetting curve** — the spacing effect, one of the best-documented findings in psychology
(Cepeda et al. 2006 meta-analysis: 839 assessments across 317 experiments). Consistent
repetition of the same distinctive cues is not "boring" — it is how the trail stays
walkable. ([mental & physical availability](https://umbrex.com/resources/frameworks/marketing-frameworks/mental-and-physical-availability-framework/), [Ebbinghaus & spacing](https://www.taalhammer.com/the-forgetting-curve-hermann-ebbinghaus/), [Cepeda 2006 via Read Master](https://readmaster.org/blog/forgetting-curve-ebbinghaus))

**Analogy.** A path through a forest. Walked weekly, it stays obvious. Abandoned for a
season, it disappears — and cutting a *new* path every month means none ever becomes a road.
(Also: Ebbinghaus's actual data says retention falls to ~34% after a day for *meaningless
syllables*; the pop-culture "you forget 70% in 24h" is a myth. Real content decays slower —
but it decays.) ([what Ebbinghaus actually measured](https://lmspedia.org/forgetting-curve/))

**Falsification.** If brands were just promises or positioning statements, inconsistent
visuals would cost nothing. System1/IPA measured the opposite: inconsistent branding could
cost studied brands £3.5bn over five years. ([System1 analysis](https://system1group.com/brand-consistency-compound-creativity))

**In our studio.** The rotation system exists *because* of the spacing effect — R1–R7
rotating themes is spaced repetition for an audience. The brand kit in `data/brand.json`
is the set of cues that must survive every carousel.

---

## 5. Why does the different thing get remembered?

**Mechanism.** The Von Restorff (isolation) effect, from Hedwig von Restorff's 1933
experiments: the item that differs from its context gets *privileged encoding* and
*distinct retrieval cues* — it pops out at perception and is recalled better later.
Neuroscience follow-ups link it to frontal-lobe attention mechanisms and the P300
component; the careful modern treatment is Hunt (1995), "The subtlety of distinctiveness:
what von Restorff really did," and Chee & Goh (2018) contrasting distinctive processing
with retrieval-cue efficacy. ([Frontiers PFC study](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2014.00410/full), [Hunt 1995 & Chee & Goh 2018 references](https://loterre.istex.fr/P66/en/page/-GDVH1Z2G-1), [UX application](https://blog.uxtweak.com/von-restorff-effect/))

**Analogy.** One red sock in a drawer of white socks. You don't try to remember it; you
*can't avoid* it.

**Falsification.** If distinctiveness didn't drive memory, recall of the isolated item
would equal recall of background items. Von Restorff's own data — and a century of
replications — say otherwise.

**In our studio.** This is the mechanism behind the Distinctive Asset Grid (Romaniuk):
an asset only works if it's *unique in the category* — the red sock nobody else is
wearing. When we add design plugins, each new pack must be checked against existing assets
so distinctiveness doesn't erode by accident.

---

## 6. Why do more choices slow people down?

**Mechanism.** Hick's Law (Hick 1952, Hyman 1953) says decision time grows with the
*information* in the choice: T ≈ b·log₂(n+1). The deep reason is that this law falls out
of *information theory* (Shannon, 1948) — reacting to one of n equally likely stimuli
requires processing log₂ n bits, and brains, like any channel, take time proportional to
bits. It's not an interface quirk; it's thermodynamics-of-information applied to minds.
([Laws of UX, 2nd ed.](https://www.oreilly.com/library/view/laws-of-ux/9781098146955/ch04.html), [guide with formula](https://www.mv3marketing.com/glossary/hicks-law/))

**Analogy.** Finding a name in a phone list of 3 vs 1,000. With 3 you glance; with 1,000
you scan, sub-group, compare — the extra time isn't laziness, it's bits.

**Falsification.** A 30-item menu would be answered as fast as a 3-item menu. Every
landing-page A/B test ever run disagrees.

**In our studio.** One toggle per plugin card. One primary action per state in the gateway.
The panel isn't minimal for fashion — it's minimal because log₂(1) = 0.

---

## 7. Why does the ending dominate the memory of an experience?

**Mechanism.** Memory doesn't record video; it stores *summary snapshots*. Kahneman &
Fredrickson (1993) found we judge experiences by the emotional **peak** and the **end** —
duration-weighted averaging is not what the brain does. The mechanism makes evolutionary
sense: continuously recording an experience would be metabolically ruinous; storing
"the worst/best moment and how it concluded" is a compact, decision-useful summary. The
brutal demonstration: Do, Rupert & Wolford's randomized trial (*Pain*, 2003) — colonoscopy
patients whose procedure was deliberately extended with milder discomfort remembered the
*whole thing* as less bad and were more willing to return. ([peak-end marketing applications](https://www.choicehacking.com/2021/01/30/peak-end-3-ways-ikea-walmart-perfect-experiences/), [trial summary](https://ameliasgagne.com/blog/peak-end-rule-customer-experience))

**Analogy.** A photo album, not a film. When you remember a holiday, you don't replay the
flight delays hour by hour — you flip through ten photos, and two of them decide the whole
rating.

**Falsification.** If duration dominated, the longer procedure in the 2003 trial would
have been remembered as worse. It was remembered as *better*.

**In our studio.** Every export ends with a designed confirmation ("what happens next" —
hand-off to the scheduler). That screen is not decoration; it is the last photo in the
album for every session.

---

## 8. Why do versioned feedback loops beat big batches?

**Mechanism.** Because claims about a system are only as good as their last measurement.
The Langfuse line of LLM-ops research (open-source, self-hostable) treats prompts as
*versioned artifacts* linked to execution traces, with dataset evaluations gating
promotion — reproduce, compare, promote, never assume. Google Cloud's guidance states the
same loop from the tuning side: start with prompting, move on only when evals show it
stopped working. And Ebbinghaus supplies the memory angle: each eval cycle is a *spaced
repetition for the system itself* — feedback at intervals beats one giant review because
each pass flattens the next decay curve. ([Langfuse eval stack](https://dev.to/mech_app_ai/langfuse-eval-stack-trace-storage-prompt-versioning-and-dataset-snapshots-1bn1), [ACM reference model citing Langfuse](https://arxiv.org/html/2608.11166v2), [prompt vs fine-tune](https://www.honeyhive.ai/learn/prompt-engineering-vs-fine-tuning))

**Analogy.** Steering a ship by looking out the window every minute vs. once a day. Same
distance traveled, very different arrival rates.

**Falsification.** If unmeasured systems improved reliably, there would be no market for
observability platforms and no reason the verify-before-promote rule appears in every
serious LLM-ops reference. The market exists; the failures it watches are the falsification
of "trust, don't verify."

**In our studio.** This is the "brutal facts" clause of the build: `verify-plugins` gates
every commit, eval scenarios gate every prompt promotion, and traces mean a regression is
*a fact you can point at*, not a feeling.

---

*Compiled 2026-12-08. Every answer cites the primary researcher or paper; the falsification
test is the Feynman check that we actually understand the mechanism rather than the slogan.*
