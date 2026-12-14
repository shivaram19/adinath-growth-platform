# ADR 0001 — Single repository with all functionalities together

- **Status:** Accepted
- **Date:** 2026-12-14
- **Decision makers:** Operator (project owner), via explicit directive: *"ADR, make a single repo, with all functionalities together"*

## Context

Until now the platform lived in two Git repositories, one nested inside the other's working directory:

1. **Parent** — `github.com/shivaram19/adinath-growth-platform` (`/home/rajneesh/Documents/adinath`)
   Holds the knowledge shelf (`docs/`, `content/`), n8n workflows (`workflows/`), mocks (`mocks/`), the AI service (`ai-service/`), and the platform's Oracle deployment runbook (`open-carrusel/docs/deploy-oracle.md`, shipped inside the Studio). Its `.gitignore` excluded `open-carrusel/` ("vendored OSS service — clone it, don't commit it").
2. **Nested app** — `github.com/shivaram19/open-carrusel` (`/home/rajneesh/Documents/adinath/open-carrusel`)
   Holds the Operator Studio (Next.js UI, chat pipeline, knowledge retrieval, gateway, prompt lab, observatory, Docker image), forked from upstream `Hainrixz/open-carrusel`.

Two-repo operation has created real friction, now that the Studio depends directly on the parent's knowledge shelf and the parent repo already builds the app's Docker image:

- Every feature round requires **two commits, two reviews of diff scope, and two pushes**; the two repos can drift out of sync.
- The Docker build context is already the parent repo (`docs/deploy-oracle.md`) — the "separate vendored service" boundary is no longer true in practice.
- New contributors (and the operator's yoga instructor) face two remotes when there is only one product.

## Decision

**Consolidate into one canonical Git repository: `github.com/shivaram19/adinath-growth-platform`.**

1. **Merge the nested repo's full history into the parent via a subtree merge** (`git merge -s ours --allow-unrelated-histories` + `git read-tree --prefix=open-carrusel/`), so the entire Studio commit history remains reachable from `main` in the single repo.
2. **Keep the Studio at the `open-carrusel/` path inside the repo** — do *not* move it to the repository root. Rationale:
   - `src/lib/knowledge.ts` resolves the knowledge shelf via `path.join(ROOT, "..", "docs")` and `"../content"`. Keeping the path preserves every relative path, script, and test unchanged.
   - `open-carrusel/docker-compose.yml` and `open-carrusel/docs/deploy-oracle.md` already assume the app at `open-carrusel/` and the build context at the repo root.
3. **Track `open-carrusel/` in Git**: remove the `open-carrusel/` ignore entry from the root `.gitignore`. `open-carrusel/.gitignore` becomes an ordinary subdirectory `.gitignore` (its `/`-anchored rules — `/node_modules`, `/.next/`, `/data/`, `/public/uploads/`, `.env*`) continue to apply correctly at that path.
4. **Preserve local runtime state untouched**: `data/` (carousels, chats, traces, prompts, gateway, canvas scenes) and `public/uploads/` remain gitignored runtime state, backed up as before.
5. **`github.com/shivaram19/open-carrusel` becomes a read-only archive.** It is not deleted or rewritten; the canonical remote going forward is `adinath-growth-platform`. Upstream (`Hainrixz/open-carrusel`) remains a fetch-only remote for future OSS patches if desired.
6. **Local working directory continuity**: replace the two `.git` directories with a single root `.git` pointing at the merged history (both old `.git` directories backed up outside the tree first). Uncommitted work in progress is preserved on disk without churn.

## Alternatives considered

- **Move the Next.js app to the repository root** — rejected: breaks `../docs`/`../content` resolution, Dockerfile paths, compose paths, and every `open-carrusel/...` doc reference for zero functional gain.
- **Keep two repos and automate sync** — rejected: adds automation to maintain a boundary that no longer reflects how the system is built or deployed.
- **Fork-and-rename the canonical repo to `open-carrusel`** — rejected: the product is the growth platform (knowledge shelf + workflows + AI service + Studio); the parent repo is the umbrella.

## Consequences

- **Positive:** one commit per feature round, one PR/branch per change, one clone for onboarding and Oracle deployment (`git clone … && cd adinath-growth-platform && docker compose up --build`), atomic knowledge-shelf + retrieval changes.
- **Positive:** repository size grows only by the tracked Studio source (runtime `data/`, `uploads/`, `node_modules/`, `.next/` stay ignored); no binary history was stored in either repo.
- **Trade-off:** the `open-carrusel` subdirectory name is historical (the product is the Adinath Operator Studio). A future ADR may rename the directory with `git mv` if desired; it is cosmetic, not structural.
- **Trade-off:** the standalone `shivaram19/open-carrusel` GitHub repo stops receiving pushes; anyone bookmarking it must use `adinath-growth-platform` (documented in `README.md`).

## Verification (definition of done for the migration)

- [x] `git log --oneline -- open-carrusel/src/lib/knowledge.ts` shows the Studio's commit history in the single repo (verified in the merged tree).
- [x] `git status` is clean (runtime state gitignored; `.env.local`, `data/`, `uploads/`, `node_modules/`, `.next/` confirmed ignored).
- [x] From `open-carrusel/`: `npm run doctor` 8/8 green (incl. `verify:canvas`), `npx tsc --noEmit` clean — verified in the unified working tree on 2026-12-14.
- [x] `TMPDIR` build (`npm run build`) clean from the unified tree (2026-12-14).
- [ ] `docker compose config` not run locally (`docker compose` plugin not installed on this host); `open-carrusel/docker-compose.yml` is unchanged and the first image build runs on the VM.
- [x] `open-carrusel/docs/deploy-oracle.md` updated to a single-clone flow.
- [x] Push to `github.com/shivaram19/adinath-growth-platform` is a fast-forward (no force-push).
