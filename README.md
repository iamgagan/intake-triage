# intake-triage

An internal intake-triage tool for project requests. You file an intake (title, description,
budget range, timeline, industry); it's saved immediately to a local database and then enriched
by an LLM that adds a 2–3 sentence summary, three tags, and a risk checklist. The app is three
screens — create → list → detail — and the AI call runs entirely server-side and never blocks
or fails the save: enrichment happens "on read" when you open an intake's detail page, so a
slow, missing, or failing model only ever shows a retryable error state, never a lost intake.

## Stack

- **Next.js 15 (App Router) + React 19 + TypeScript**
- **Prisma 6 + SQLite** (local `prisma/dev.db`)
- **OpenRouter** for the LLM, called server-side via the OpenAI-compatible `openai` SDK
  (model `openai/gpt-4o-mini`)

## Prerequisites

- [Bun](https://bun.sh) (package manager and runner — this project uses `bun`/`bunx`, not npm)
- An [OpenRouter](https://openrouter.ai) API key (only needed for AI enrichment; the app runs
  and saves intakes without one)

## Install

```bash
bun install                  # installs deps; postinstall runs `prisma generate`
bunx prisma migrate dev      # creates prisma/dev.db and applies the schema
```

## Environment

Set the key in `.env.local` (gitignored):

```
OPENROUTER_API_KEY="sk-or-v1-..."
DATABASE_URL="file:./dev.db"
```

`DATABASE_URL` is also kept in `.env` for the Prisma CLI. See `.env.example` for the full list.
Without `OPENROUTER_API_KEY`, intakes still save — enrichment just shows a failed/retry state
until a key is present.

## Run

```bash
bun run dev
```

Then open **http://localhost:3000** (redirects to `/intakes`).

## Tests

```bash
bun test
```

The test suite currently covers the AI enrichment parsing and fallback behavior.

## Useful commands

```bash
bun run build              # production build
bun test                   # run tests
bunx prisma migrate dev    # create/apply migrations
bunx prisma studio         # inspect the SQLite database
```
