# Decisions

> Working log for the intake-triage tool. Pre-filled only with decisions actually made and
> checks actually run. `TODO` marks anything unconfirmed — fill it in yourself.

## Plan

Build an internal intake-triage tool: **create project request → list → detail**, with an
AI-generated **2–3 sentence summary, 3 tags, and a risk checklist** on the detail view. Ship
the thin end-to-end slice before any extras.

Intake fields: title, description, budget range (string), timeline (string), industry
(string), created_at timestamp. Persisted to local SQLite.

Build order is three milestones: M1 creation + persistence (no AI), M2 server-side enrichment
on creation (non-blocking, mechanism B), M3 failure/edge hardening. UX states (loading, empty,
error) are first-class throughout.

As of this session: the thin slice is **built, browser-verified, and tested**. It was scaffolded
by a parallel-subagent workflow (foundation → 3 feature slices → integrate); all three milestones
landed. The AI provider was swapped from OpenAI to OpenRouter (quota exhausted). Real enrichment
was confirmed in the browser. A `/dashboard` (counts by status + tag) and a unit-test suite for
the pure enrichment core were then added.

## Key decisions + why

- **Next.js (App Router) + TypeScript** — chosen by Gagandeep. _Why: TODO (not stated)._
- **Prisma + SQLite** — chosen by Gagandeep. _Why: TODO (not stated)._
- **LLM called server-side only** — to keep the key off the client. _Provider: OpenRouter_
  (see swap below); enforced with `import "server-only"` in `lib/openai.ts`, imported only by
  the enrich route handler.
- **AI provider: OpenRouter (was OpenAI)** — swapped after the OpenAI quota was exhausted.
  OpenRouter is OpenAI-API-compatible, so we kept the `openai` SDK and only repointed
  `baseURL` → `https://openrouter.ai/api/v1`, key → `OPENROUTER_API_KEY`, model →
  `openai/gpt-4o-mini`. _Why: smallest possible change to unblock; no call-site or schema edits._
- **AI generates summary + 3 tags + risk checklist** — triggered on intake creation.
- **AI enrichment must never block saving an intake** — persist the intake first, enrich after.
  _Why: a slow or failing AI call must not fail or delay the save._
- **Enrichment mechanism: B (trigger-on-read)** — save the intake with `enrichmentStatus =
  pending`; the detail view triggers enrichment on first load if still pending. _Why: same UX
  as fire-and-forget but no enrichments lost to request/process teardown; self-healing._
- **Store tags and risk checklist as JSON strings** — SQLite has no native array/JSON column
  in this setup, so serialize on write and `JSON.parse` on read.
- **UX states are first-class** — every view handles loading, empty, and error explicitly;
  at least one clear, user-visible error path (enrichment failure on the detail view).
  _Why: Gagandeep called this out as something we care about._
- **Thin end-to-end slice first** — get create→list→detail→enrichment working before extras.
  _Why: TODO (preference stated, rationale not elaborated)._
- **Pure core extracted to `lib/enrichment.ts`** — validation, defensive JSON parsers, and the
  dashboard aggregations live in one side-effect-free module. _Why: `lib/openai.ts` has
  `import "server-only"`, which throws under a test runner; the pure module is unit-testable and
  also kills the duplicated parsers that were in the detail page._
- **`bun test` as the test runner** — built-in, no extra deps beyond `@types/bun`; matches the
  bun-only rule. Tests cover the pure core's edge cases (50 cases).
- **Dashboard counting semantics** — a tag counts once per intake (deduped within an intake, so
  it means "intakes carrying this tag"); unknown enrichment statuses count toward `total` only,
  never a bucket. _Why: makes the numbers unambiguous and the buckets always sum to ≤ total._

## How I verified it works

Checks actually run this session:
- `bunx tsc --noEmit` — exits 0 (clean) after the scaffold, and again after the OpenRouter swap.
- `bun run build` (via the integrate agent) — succeeded; produced a valid route map
  (`/` and `/intakes/new` static; `/intakes`, `/intakes/[id]`, `/api/intakes/[id]/enrich` dynamic).
- Invariant spot-checks by grep:
  - no `OPENAI_API_KEY` / `OPENROUTER_API_KEY` references anywhere under `app/` (key stays server-side);
  - save path (`app/intakes/actions.ts`) imports only `redirect` + `prisma` — no LLM import;
  - `JSON.stringify` on write (enrich route), `JSON.parse` on read (detail page).
- `bun test` — 50/50 pass over `lib/enrichment.ts` (validation, parsers, status/tag counts).
- `bun run build` — still passes; route map now includes `ƒ /dashboard`.
- A real browser run of create → list → detail with a live OpenRouter key confirmed enrichment
  (done by Gagandeep).

## Tradeoffs

- **JSON strings in SQLite** instead of a relational tags table / Postgres `jsonb`: simpler
  for the slice; loses queryability and validation on those fields. Accepted for now.
- **AI after save** instead of synchronous enrichment: save is always fast and reliable, but
  the detail view may show an intake before its AI fields are populated. Handled by a
  first-class loading/pending state on detail (mechanism B triggers enrichment on first view).
- Other tradeoffs (SQLite vs Postgres, App Router vs Pages): TODO — not discussed.

## What I learned

- A `"use server"` module may export **only async functions**. `actions.ts` also exported a
  plain state object, which Next.js stripped on the client → `undefined` → a prerender crash on
  `/intakes/new`. Fix: the constants/types moved to a non-server module
  (`app/intakes/create-intake-state.ts`); `actions.ts` now exports only the action.
- OpenRouter being OpenAI-API-compatible made the provider swap a 3-line change — base URL,
  key name, model slug — with no call-site changes.
- `import "server-only"` makes a module un-importable from a test runner — pure logic has to be
  factored out of server-only files to be unit-tested.
- Bun's `it.each` SPREADS a row that is itself an array. A bare `[]` row passed zero args to the
  callback, so Bun treated the callback's parameter as a `done` callback and the test timed out.
  Fix: wrap each row in a tuple (`[[]]`) so the value arrives as a single argument.

## If I had one more day

- Run the create → list → detail flow in the browser with a live key and confirm a real
  enrichment round-trip (and the failed/retry path by forcing an error).
- Add the optional OpenRouter `HTTP-Referer` / `X-Title` headers; consider a non-OpenAI model.
- Tests (none yet), edit/delete, search, and auth. _Priority order: TODO._
