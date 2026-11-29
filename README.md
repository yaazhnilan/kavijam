# Kavijam

Write poems together, one line at a time. Kavijam is a mobile-friendly web app where poets start a jam (haiku, tanka, Tamil kural or free verse), others add the next line, and the finished poem is published with every poet credited.

## What's in v1

- **Sign-in:** Google, or play as a guest. Guests can jam right away and later link Google to keep everything.
- **Jams:** start a jam with a form, language (English, Tamil, or both), title and prompt; join from the open list, a share link or a 6-letter code; no one writes two lines in a row; live updates when a new line lands; a syllable or seer counter while you type.
- **Feed:** Latest and Following tabs, likes and saves.
- **Profiles:** pen name, display name, avatar and cover image, bio, city, link, languages, favourite forms, stats, up to 3 pinned poems, tabs for poems, jams in progress, saved and liked.
- **Follows:** one-way follows. Private accounts approve follow requests. Mutual follows show as friends.
- **Direct messages:** one-to-one chats that update instantly, sharing poems into a chat, a Requests inbox for people you don't follow, mute, block and report. Each person chooses who can message them (everyone, people they follow, no one).
- **Notifications:** new follower, follow request, request accepted, new message, jam invite, a new line in your jam, and jam finished.
- **Safety:** block, report (users, poems, lines, messages), a starter profanity filter, a 13+ age check at sign-up, and an admin page to review reports, remove lines or messages, and suspend accounts.
- **Privacy:** download my data (JSON), delete my account, draft privacy policy and terms pages.

Planned for later: AI co-writer, live typing in jams, Tamil meter checks and side-by-side translation, push notifications, daily prompts.

## Stack

- Next.js 15 (App Router, Server Actions) + TypeScript + Tailwind CSS 4
- Supabase: Postgres with row-level security, Auth (Google + anonymous), Realtime, Storage
- Vitest for unit and database-rule tests, Playwright for browser tests

All rules that matter (turn order, follow requests, who can message whom, blocks, admin powers) are enforced in Postgres, in `supabase/migrations/`, not just in the UI.

## Run it locally

You need Node 20+ and Docker.

```bash
npm install
npx supabase start          # starts Postgres, Auth, Realtime and Storage in Docker
cp .env.example .env.local  # then paste the API URL and publishable/anon key that `supabase start` printed
npm run dev                 # http://localhost:3000
```

Guest play works locally with no extra setup. To try Google sign-in locally, set `enabled = true` under `[auth.external.google]` in `supabase/config.toml` and put your client ID and secret in `supabase/.env` as `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`.

### Make yourself an admin

After signing in once, run this in the Supabase SQL editor (or `psql`), replacing the pen name:

```sql
update public.profiles set is_admin = true where pen_name = 'your_pen_name';
```

The Admin button then appears in Settings.

## Tests

```bash
npx supabase start   # the database tests and browser tests need the local stack
npm test             # unit tests + database rule tests
npm run build && npm run test:e2e
```

## Deploy

1. Create a Supabase project and run the migrations: `npx supabase link --project-ref <ref>` then `npx supabase db push`.
2. In Supabase, under Authentication: turn on **Anonymous sign-ins** and **Manual linking** (so guests can link Google), and add the **Google** provider with your OAuth client ID and secret. Add `https://<your-domain>/auth/callback` to the redirect URLs.
3. Deploy to Vercel with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_SITE_URL`.
4. Before launch, have the privacy policy and terms (in `src/app/privacy` and `src/app/terms`) reviewed and add a contact email.

## Project layout

```
src/app/              pages (App Router); (app)/ holds the signed-in pages
src/app/actions/      server actions for auth, profile, jams, social, messages, admin
src/components/       UI components (PoemCard, ChatRoom, LineComposer, …)
src/lib/              Supabase clients, session helpers, forms and syllable counting
supabase/migrations/  database schema, functions and row-level security
tests/                unit, database-rule and Playwright tests
```
