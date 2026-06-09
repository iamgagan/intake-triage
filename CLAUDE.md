# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Internal intake-triage tool. A user files a **project request** (intake), then the app
enriches it with an **AI-generated summary, 3 suggested tags, and a risk checklist**.

Core flow: **create intake → list → detail**.

Build the thin end-to-end slice first (create → persist → list → detail → AI enrichment
visible on detail). No extras until that slice works.

## Stack

- **Next.js (App Router) + TypeScript** — UI and server actions / route handlers
- **Prisma + SQLite** — persistence (single local `dev.db`)
- **OpenAI** — called **server-side only**; never expose the key or call it from the client

## Invariants (do not violate)

- **AI must never block saving an intake.** Persist the intake first and return success;
  generate the summary/tasks/risk checklist after the save (or out-of-band) and update the
  record. A failed or slow AI call must not fail or delay the create.
- **Tags and the risk checklist are stored as JSON strings** in SQLite (serialize on write,
  `JSON.parse` on read). SQLite has no native array/JSON column here.
- **OpenAI runs server-side.** Key comes from env; no client-side calls.

## Commands

Package manager: **bun** (never npm/npx).

```bash
bun run dev                 # Next.js dev server
bunx prisma migrate dev     # apply schema changes / create migration
bunx prisma studio          # inspect the SQLite DB
```
