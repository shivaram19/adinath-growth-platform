# Creative lineage — the people who built systems for helping, and what Adinath takes from each

*The world is full of creative people who worked out of love for people — and the best of them didn't leave opinions, they left **systems of principles that were practiced, verified, and cited** by the generations after them. This doc is our inheritance map: each person below contributed a validated system that is directly load-bearing in the Adinath platform. Rule, same as everywhere in this repo: a principle that doesn't change something we actually ship is decoration — every entry ends with the artifact it governs.*

## 1. Behavior change & habits — the science of "people actually doing the thing"

| Who | System (validated how) | What it says | What it governs in Adinath |
|---|---|---|---|
| **BJ Fogg** (Stanford Behavior Design Lab, founded 1998; [model cited 20,000+ times](https://yukaichou.com/behavioral-analysis/bj-fogg-extended-part-1-of-2/); [Tiny Habits, 2019](https://www.bjfogg.com/)) | **B = MAP** — Behavior happens only when Motivation, Ability, and a Prompt converge at the same moment | Motivation is the least reliable lever; shrink the behavior until it's trivial, anchor it to an existing routine, celebrate instantly | The 21-day challenge design (daily 5-minute practices, not 60-minute classes); the 4-7-8 first post ("works tonight, no mat, no app"); nurture-drip emails as scheduled prompts |
| **Richard Thaler & Cass Sunstein** ([*Nudge*, 2008; Thaler — Nobel Memorial Prize in Economics 2017](https://www.qualtrics.com/articles/strategy-research/choice-architecture/)) | **Choice architecture** — defaults, framing, and salience steer behavior without removing freedom | People stick to defaults; make the good choice the easy choice | Class booking defaults (pre-filled preferred batch), the landing page's single primary CTA, review-request timing right after class ends (choice presented at the moment of peak goodwill) |
| **Mihaly Csikszentmihalyi** (*Flow*, 1990 — decades of ESM field research) | **Flow** — deep engagement when challenge ≈ skill, goals are clear, feedback is immediate | Beginners quit when challenge >> skill; growth happens at the edge | Class leveling (beginner → intermediate tracks), the scoreboard's instant feedback, challenge-day progression that raises difficulty one notch at a time |
| **Daniel Kahneman** (Nobel 2002; *Thinking, Fast and Slow*, 2011) | **Peak–end rule** — people remember an experience by its peak and its ending, not its average | One great moment + a strong close beats uniformly "fine" | Class structure (peak pose mid-class, savasana + personal send-off at the end); the win-back message written to end on warmth, not guilt |
| **James Clear** (*Atomic Habits*, 2018 — synthesis of behavior research; [honesty label: trade book, not peer-reviewed]) | **Identity-based habits** — every rep is a vote for the person you want to become | "I'm someone who moves every morning" outlasts "I should exercise" | Challenge copy written in identity language ("become a person who shows up"), streak framing in check-ins |

## 2. The yoga lineage — systems of practice built to reach *every* body

| Who | System (validated how) | What it says | What it governs in Adinath |
|---|---|---|---|
| **Tirumalai Krishnamacharya** (1888–1989; teacher of Iyengar, Jois, Desikachar) | **Viniyoga** — the practice must fit the person, never the reverse | "Teach what is appropriate to the individual" — his live teaching, documented by his students and in *Yoga Makaranda* (1934) | Our no-one-size-fits-all batching; intake questions on the landing form that route people to the right class |
| **B.K.S. Iyengar** (*Light on Yoga*, 1966 — the book that made yoga globally teachable; millions of certified-practitioner lineage) | **Alignment + props** — precision and support make yoga accessible to the stiff, the old, the injured | Nobody is "too inflexible for yoga"; the tool adapts to the body | The beginner-default rule in every post; props-and-modifications as standard in class descriptions; "all bodies welcome" as an operational promise, not a slogan |
| **T.K.V. Desikachar** (*The Heart of Yoga*, 1995) | **Yoga as therapy** — breath-led, individualized, quiet about dogma | Practice is a means, not an identity; measure by how the person's life improves | The science-first, faith-neutral messaging rule; breathwork (4-7-8, pranayama) as the front door to the studio |
| **Swami Sivananda** (*Karma Yoga* teachings, 1930s–50s; Divine Life Society) | **Service as practice** — the work itself is the offering | Do the work excellently, without attachment to the reward | The platform's entire ethos — the CRM/nurture machinery exists to *serve* people faster (5-minute replies), not to extract from them |
| **Swami Vivekananda** (*Raja Yoga* lectures, 1896 — first secular, science-framed presentation of yoga to the modern mind) | **Yoga as verifiable inner science** | "Each soul is potentially divine" — practice is experiment, not belief | The historical precedent for our exact positioning: heritage name (Adinath), evidence-first content |
| **The Adinath figure himself** (Ādinātha — "the first teacher" of the Haṭha tradition, per the Goraksha lineage texts) | **The original transmission** — knowledge passed person-to-person out of care | Teaching is relationship before it is technique | Why the studio is named what it is; the review-to-content loop that turns one student's experience into another's doorway |

## 3. Design systems & craft — how the work looks and reads

| Who | System (validated how) | What it says | What it governs in Adinath |
|---|---|---|---|
| **Dieter Rams** (Braun, 1960s–90s; the [Ten Principles of Good Design](https://www.vitsoe.com/us/about/good-design)) | **"Less, but better"** — good design is honest, unobtrusive, long-lasting | Every element must justify its existence | Hub UI restraint (no dashboards-for-dashboards'-sake; the Today page shows only needs-action items); slide layouts with one idea per slide |
| **Don Norman** (*The Design of Everyday Things*, 1988/2013; *Emotional Design*, 2004 — human-centered design canon) | **Affordances + 3 levels** (visceral/behavioral/reflective) | Design for how people *actually* behave, then for how they feel about it | The kanban that reads at a glance; the landing form with zero jargon; the reflective level: members feeling *proud* to be Adinath people (merch-worthy brand, shareable reviews) |
| **Josef Müller-Brockmann** (*Grid Systems in Graphic Design*, 1981 — the discipline behind Swiss modernism) | **The grid** — systematic alignment produces trust and clarity | Order is a form of respect for the reader | Carousel slide system (fixed margins, consistent kicker/headline/body/footer zones in `content/posts/*/build.js`) |
| **Massimo Vignelli** (*The Vignelli Canon*, 2010) | **Typographic discipline** — few typefaces, used with conviction | Two families, well-chosen, beat ten | Playfair Display + Inter, locked in the brand config — no slide ever improvises a third font |
| **Edward Tufte** (*The Visual Display of Quantitative Information*, 1983) | **Data-ink ratio + evidence** — maximize truth per pixel, never decorate data | Chartjunk is lying with extra steps | The value map and scoreboard: every number real, every claim cited, `kind: study/survey/internal` honesty labels — Tufte's "evidence" as an engineering rule |
| **Christopher Alexander** (*A Pattern Language*, 1977 — 253 verified patterns; direct ancestor of software design patterns) | **Patterns as reusable, validated solutions** to recurring human problems | Good solutions are discovered by watching what works, then named and shared | Our entire OSS-adoption method: each workflow in `workflows/` is a named pattern (lead-capture, nurture-drip, review-request) lifted from validated open-source practice, not invented from scratch |

## 4. Persuasion with ethics — reaching people without manipulating them

| Who | System (validated how) | What it says | What it governs in Adinath |
|---|---|---|---|
| **Robert Cialdini** (*Influence*, 1984 — principles derived from peer-reviewed experiments) | **Six principles**: reciprocity, scarcity, authority, consistency, liking, social proof | People say yes for predictable reasons; use them honestly or not at all | Review-to-content loop (social proof), early-bird pricing (honest scarcity — real deadline), teacher credentials on the site (authority), 4-7-8 post (reciprocity: value first, ask second) |
| **Joseph Campbell** (*The Hero with a Thousand Faces*, 1949 — comparative mythology) | **The hero's journey** — departure, trials, return transformed | People don't buy products; they star in stories | The 21-day challenge arc: "your old routine → 21 days of practice → the person who shows up"; every testimonial framed as the member's journey, not our advertisement |
| **Pixar's 22 rules of storytelling** (Emma Coats, 2011 — distilled from Pixar's story room) | Craft rules like "you admire a character for trying more than for their successes" | Emotion is engineered, not accidental | Caption and slide copy reviews against the rules — struggle shown honestly (day-3 soreness is content too) |
| **Seth Godin** (*Permission Marketing*, 1999; *Tribes*, 2008) | **Permission + tribes** — market to people who asked; lead a group with a shared purpose | Interruption marketing is theft of attention; permission compounds | The nurture drip only emails people who opted in via the form; the challenge framed as a tribe ("your 6am people"), not a product |
| **Kevin Kelly** ([*"1,000 True Fans"*, 2008](https://kk.org/thetechnium/1000-true-fans/)) | **Small-business math** — a creator needs ~1,000 true fans, not millions of impressions | Depth beats reach for a local studio | The whole strategy: 200 enrolled members × ₹2,500/month is a thriving studio — so the platform optimizes for enrollment depth (CRM pipeline) over vanity reach |

## 5. Systems built from love at scale — proof that "helping people" is a design discipline

| Who | System (validated how) | What it says | What it governs in Adinath |
|---|---|---|---|
| **Muhammad Yunus** ([Nobel Peace Prize 2006](https://www.nobelprize.org/prizes/peace/2006/yunus/facts/); Grameen Bank) | **Social business** — a business whose profit recirculates into the mission | Sustainability and service are the same system when designed right | The studio's economics: revenue funds free community classes; the platform's job is making the paying core healthy enough to give |
| **Paul Polak** (*Out of Poverty*, 2008; IDE — [design for the other 90%](https://www.ideo.org/)) | **Human-centered design for people with little money** — affordable, dignified, market-based | The poor are customers, not charity cases; design *with* them | Pricing honesty (no lock-ins, transparent fees — the FAQ auto-reply quotes exact numbers); designing for WhatsApp-first users, not desktop-first |
| **Amartya Sen** ([Nobel 1998](https://www.nobelprize.org/prizes/economic-sciences/1998/sen/facts/); capability approach) | **Measure what people can *be* and *do***, not what they own | Development = expanded human capability | Our metrics philosophy: the scoreboard tracks transformation (people enrolled, sleeping better, showing up) — revenue is a trailing indicator of capability delivered |
| **Carl Rogers** (person-centered therapy, 1951 — the most empirically studied therapy tradition of the 20th century) | **Unconditional positive regard** — people grow when met with acceptance, not judgment | The relationship is the intervention | The tone of every automated message: the WhatsApp auto-reply, the win-back nudge, and the ≤3★ review response never shame, never pressure |
| **Viktor Frankl** (*Man's Search for Meaning*, 1946 — logotherapy, built in a concentration camp) | **Meaning as the primary motivator** | People endure — and commit — for meaning, not comfort | The challenge's framing: not "get fit" but "become someone who keeps a promise to themselves for 21 days" |

## 6. The synthesis — one table from principle to shipped artifact

| Principle | Person | Shipped artifact it governs |
|---|---|---|
| Shrink the behavior, anchor it, celebrate | Fogg | 4-7-8 post; 21-day daily 5-min design; nurture prompts |
| Defaults do the heavy lifting | Thaler/Sunstein | Booking pre-fills; single-CTA landing page |
| Challenge ≈ skill, instant feedback | Csikszentmihalyi | Class leveling; live scoreboard |
| Peak + end define the memory | Kahneman | Class structure; message closings |
| Fit the practice to the person | Krishnamacharya/Desikachar | Intake routing; breathwork-first entry |
| Nobody is too stiff for yoga | Iyengar | Beginner-default copy; props standard |
| Service is the offering | Sivananda | 5-minute reply SLO; nurture machinery |
| Less, but better | Rams | Hub Today page; one idea per slide |
| The grid is respect | Müller-Brockmann/Vignelli | Carousel layout system; locked type pair |
| Evidence or it doesn't ship | Tufte | Cited value map; honesty labels |
| Patterns are lifted from validated practice | Alexander | The whole OSS-adoption method |
| Reciprocity before the ask | Cialdini | Free 4-7-8 value post → challenge CTA |
| Members star in the story | Campbell/Pixar | Challenge narrative arc; testimonial framing |
| Permission compounds | Godin | Opt-in-only nurture; tribe framing |
| 1,000 true fans beat a million impressions | Kelly | Depth-over-reach platform strategy |
| Profit recirculates into mission | Yunus | Community-class economics |
| Measure capability, not vanity | Sen | Scoreboard metrics |
| Meet people without judgment | Rogers | Every automated message's tone |
| Meaning outlasts motivation | Frankl | Identity-framed challenge copy |

*Rule going forward: when a new feature or piece of content ships, it should be traceable to a row in this table — or the table should grow a new validated row first. Standing on shoulders is a method, not a mood.*
