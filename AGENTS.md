<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Kavijam

A mobile-first web app where people write poems together, one line at a time. Next.js 16 (App Router, Server Actions), TypeScript, Tailwind CSS 4, Supabase (Postgres, Auth, Realtime, Storage) and Stripe. `README.md` has setup, deployment and scaling notes.

## Commands

| What | Command |
|---|---|
| Lint | `npx eslint` |
| Types | `npx tsc --noEmit` |
| Unit and database tests | `npm test` |
| Browser tests | `npm run build && npm run test:e2e` |
| Local Supabase | `npx supabase start` (needs Docker) |
| Rebuild the local database | `npx supabase db reset` (wipes local data) |
| OpenSpec | `openspec <command>`, or `npm run -s openspec -- <command>` if it isn't installed |

The database tests **skip themselves** when local Supabase isn't running. A green `npm test` with skipped tests has not checked any database rule: say so when reporting.

## Rules

- **Rules live in Postgres.** Turn order, privacy, blocks, limits and admin powers are enforced by row-level security, triggers and `security definer` functions in `supabase/migrations/`. A check in the UI or a server action is only a courtesy; add the real one in the database, with a test in `tests/db/`.
- **Never edit a migration that is already on the default branch.** Add a new one.
- **Every new table needs row-level security.** Default privileges give `anon` and `authenticated` full access to new tables, so a table without it is open to the world.
- **The service role key stays on the server.** Only `src/lib/pay.ts`, the Stripe webhook, the push route and `scripts/` use it. Never put it in a client component or a `NEXT_PUBLIC_` variable.
- **Hosted services are off limits without the owner's go-ahead**: `supabase link`, `supabase db push`, live Stripe keys, and load tests against a live site.
- **Writing and reading poems stay free.** Paid extras must work as "switched off" when `STRIPE_SECRET_KEY` is empty.
- **Keep screens simple**: few words, no clutter, light and dark both working.

## Spec-driven changes

`openspec/specs/` describes how the app behaves today. For a new feature or a change in behaviour:

1. `/openspec-explore` if the idea is still open, then `/openspec-propose <change>`.
2. Let the owner review the proposal before writing code.
3. `/openspec-apply-change` to build it, `/openspec-archive-change` once it is done.

Bug fixes that restore specified behaviour, copy edits, dependency bumps and refactors don't need a change. Not every area has a spec yet; when a change touches one that doesn't, specify the part you are changing.

## Skills for this repo

In `.claude/skills/`: `db-migration` (any schema, policy or function change), `poem-forms` (forms and languages), `kavijam-ui` (screens and components), `verify` (before saying work is done).
