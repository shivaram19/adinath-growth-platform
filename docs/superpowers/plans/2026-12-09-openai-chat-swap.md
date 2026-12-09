# Plan — Swap chat backend: Claude CLI → OpenAI API

Date: 2026-12-09 · Scope: `open-carrusel` (nested repo) · Branch: `main`

## Context

The chat path (`/api/chat`) spawns the Claude CLI as a file-editing agent (Bash/WebFetch/Read). The CLI's OAuth token is invalid (401), so no model-level verification of the prompt-assembly work (Phases 1–3) has ever run. The user directed: **"we have open ai, swap the claude with open ai api key"** — the OpenAI key is already validated (HTTP 200) and is our only running cost center ("API key is our only investment").

## Component Statement (presence / why / impact)

| Component | Where present | Why it exists | Impact if wrong |
|---|---|---|---|
| `ai-config.ts` (env: `OPENAI_API_KEY`, `AI_MODEL` default `gpt-4o-mini`) | server, chat route + check route | Single seam for provider config; gpt-4o-mini matches ai-service cost profile | Chat 503s or burns budget on a big model |
| `ai-tools.ts` — 6 function tools (`get_carousel`, `add_slide`, `update_slide`, `delete_slide`, `reorder_slides`, `set_carousel_meta`) | chat route tool loop | Replaces the agent's Bash file-editing with typed, lib-backed mutations of existing `carousels.ts` functions — every tool is a thin wrapper over verified code | Model hallucinates edits that never land; slides silently unchanged |
| `chat-session.ts` — `data/chats/<sessionId>.json` message store | server | Replaces `--resume`: conversation continuity client expects via `sessionId` | Every message starts from zero; operator loses context |
| Tool loop in chat route (max 8 iterations, streaming deltas) | `/api/chat` SSE | OpenAI tool-call pattern; bounds cost per run | Runaway loops burn budget; no streamed text breaks the UI |
| SSE event shape unchanged (`meta`/`token`/`result`/`done`/`error`) | route + ChatPanel | Client already parses exactly these; zero-rewrite client | Any shape drift = blank chat UI |
| `/api/chat/check` → `{available, model}`; `claudeAvailable` → `aiAvailable` rename | check route, page.tsx, ChatPanel | Honest naming; "Connect Claude CLI" empty state becomes "Connect OpenAI API key" | Operator told to install the wrong thing |
| `scripts/verify-chat.mjs` | repo scripts | Doctor: key present, live 1-token API call, session-store roundtrip, tool-schema sanity | Regressions in the new path go unnoticed |
| Real E2E: dev server POST /api/chat → slides created | manual verification once | The actual user scenario; finally unblocks model-level verification | Everything above could pass while the chat is still broken |

Research basis: OpenAI function-calling/tool loop is the documented chat-completions pattern (platform.openai.com/docs/guides/function-calling); "agent does edits via untyped Bash" → "typed tool API" is the same reliability argument as replacing shell strings with parameterized queries. Pareto (user directive): reuse `buildSystemPrompt`, traces, gateway, SSE protocol untouched — 20% new code, 80% preserved behavior.

## Decisions settled (do not reopen)

- Streaming: `stream: true` on chat.completions; delta.text streamed as `token` events; final full text as `result`.
- Model: `gpt-4o-mini` via `AI_MODEL` override. No vision (reference images) in this phase — deferred, documented.
- Tool results are summarized back to the model (slide ids/orders), not raw JSON dumps — bounds context.
- Session store caps at last 40 messages.
- `claude-path.ts` deleted (vendored upstream file; upstream repo retains it).

## Verification

1. `node scripts/verify-chat.mjs` — green (includes live API call).
2. All four existing verifies + `npx tsc --noEmit` + `npx eslint` on touched files.
3. Real E2E against dev server (TMPDIR under /home): POST "create a 3-slide carousel about morning routines" → SSE meta/token/result/done events, ≥1 slide in `data/carousels.json`, trace row appended with real sessionId.
4. Reviewers: spec-compliance + quality subagents before commit.

## Assumptions

- `OPENAI_API_KEY` copied from parent `.env` into `open-carrusel/.env.local` (gitignored, never committed).
- Cost: mini model + 8-iteration cap ≈ cents per operator session; acceptable per "only investment is the API key".

## Outcome (2026-12-09, commit `9b8c589`)

All components built as stated. Verification: 5/5 verify scripts green (plugins, knowledge, traces, gateway, chat) + tsc + eslint (one pre-existing warning); two live-model E2E runs against gpt-4o-mini — (1) slide created via tool calls (3→4 slides, 2 iterations), multi-turn recall through the session store; (2) 48 real-time token deltas streamed, result event carried full text, exitCode 0. Upstream 520 during one run exercised the error path: error event + done exitCode 1 + trace `failed:true`. Reviews: spec-compliance (1 major: truncated result event — fixed) + quality (5 majors: reorder drop-guard, in-run history growth, no token-level streaming, session write race, client dropping sessionId/error payloads — all fixed; minors: guards, dead code, verify-script hardening — fixed). Test slides removed; operator data untouched. Trace schema extended with optional `iterations`/`failed` (no breakage — required-keys check only).
