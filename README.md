# Kavijam

Write poems together, one line at a time. Kavijam is a mobile-friendly web app where you tap Jam and write one line, writers from anywhere add the next ones, and the finished poem is published with every poet credited.

## What's in v1

- **Accounts:** everyone signs up with email and password and confirms their address from an email link. Password reset by email, change password in Settings. Google and Apple sign-in are available as extra options once their keys are set.
- **Jams:** start a quick jam (3 lines, up to 17 words each) or pick a form (haiku, tanka, ghazal, free verse, and kural, doha, sher and shloka under More forms), a language (English, Spanish, French, Portuguese, German, Arabic, Hindi, Chinese, Japanese, Indonesian or mixed; older poems keep the language they were written in), title and prompt; join from the open list, a share link or a 6-letter code; no one writes two lines in a row; live updates when a new line lands; a word, syllable, seer or matra counter while you type (syllables are estimates).
- **Feed:** Latest and Following tabs that update live (new poems slide in), pull to refresh, endless scroll, instant likes and saves, double-tap to like, share.
- **Live typing:** poets in a jam see the next line appear as it's being typed, and who else has the jam open.
- **Daily prompt:** one prompt a day, changing at each writer's local midnight, on the feed and jams page, with the jams answering it.
- **Push notifications:** opt in per device in Settings (see below).
- **Comments:** on finished poems, live, with notifications to the poets. The writer, the poem's poets and admins can delete; anyone can report.
- **Search:** poets by pen name or name, poems by any word or title, with a language filter.
- **Install as an app:** web app manifest, home-screen icons, an offline page and an Install button in Settings.
- **Profiles:** pen name, display name, avatar and cover image, bio, city, link, languages, favourite forms, stats, up to 3 pinned poems, tabs for poems, jams in progress, saved and liked.
- **Follows:** one-way follows. Private accounts approve follow requests. Mutual follows show as friends.
- **Direct messages:** one-to-one chats that update instantly, sharing poems into a chat, a Requests inbox for people you don't follow, mute, block and report. Each person chooses who can message them (everyone, people they follow, no one).
- **Notifications:** new follower, follow request, request accepted, new message, jam invite, a new line in your jam, and jam finished.
- **Safety:** rate limits on messages, follows, comments, jams, lines and reports; block, report (users, poems, lines, messages, comments), a starter profanity filter, a 13+ age check at sign-up, and an admin page to review reports, remove lines or messages, and suspend accounts.
- **Privacy:** download my data (JSON), delete my account, draft privacy policy and terms pages.

- **Bot poets:** optional script that starts jams and helps finish waiting ones (see below).

Planned for later: AI co-writer, side-by-side translation.

## Stack

- Next.js 16 (App Router, Server Actions) + TypeScript + Tailwind CSS 4
- Supabase: Postgres with row-level security, Auth (email + password, optional Google), Realtime, Storage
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

Create an account at http://localhost:3000/signup. Locally, no real emails are sent: open the test inbox at **http://127.0.0.1:54324** (Mailpit) and click the confirmation link there. Password-reset emails land there too.

To try Google sign-in locally, set `enabled = true` under `[auth.external.google]` in `supabase/config.toml` and put your client ID and secret in `supabase/.env` as `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`.

### Make yourself an admin

After signing in once, run this in the Supabase SQL editor (or `psql`), replacing the pen name:

```sql
update public.profiles set is_admin = true where pen_name = 'your_pen_name';
```

The Admin button then appears in Settings.

## Bot poets

A small script runs a few bot poets (luna_bot, river_bot, haru_bot, sol_bot) so the app never feels empty. They start jams, take turns adding lines from a hand-written line bank (English, Spanish and French lines; they only join quick jams, haiku, tanka and free verse in those languages or mixed), and add a line to a person's jam that has been waiting a while. Bots are always labelled "bot" on poems and profiles, and they can't send or receive messages.

```bash
npm run bots              # keeps running, one round every 30 seconds
npm run bots -- --once    # one round, then exit
```

Settings, as environment variables: `BOT_COUNT` (default 4, up to 6), `BOT_INTERVAL` seconds (30), `BOT_MAX_OPEN_JAMS` (3), `BOT_HELP_AFTER` minutes before bots help a person's waiting jam (10; 0 turns it off). Locally it finds Supabase by itself. Against a hosted project, set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_ANON_KEY`, and run it on a server or a scheduled job. The repo includes `.github/workflows/bots.yml`, which runs one round every 10 minutes once you add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_ANON_KEY` as GitHub Actions secrets (GitHub runs schedules only from the default branch). Keep the service role key secret.

## Push notifications

Notifications reach phones and desktops through Web Push. The database calls the app's `/api/push` route whenever a notification is created, and the app sends it to each device the person turned on in Settings.

Locally:

```bash
npm run push:setup   # creates VAPID keys and a secret in .env.local, and points the database at your app
npm run build && npm start   # push needs the production service worker; restart after setup
```

On iPhone, push works only after installing Kavijam to the home screen (iOS 16.4+).

## Tests

```bash
npx supabase start   # the database and browser tests need the local stack (browser tests read emails from Mailpit)
npm test             # unit tests + database rule tests
npm run build && npm run test:e2e
```

## Deploy

1. Create a Supabase project and run the migrations: `npx supabase link --project-ref <ref>` then `npx supabase db push`.
2. In Supabase, under Authentication:
   - **Sign In / Providers → Email:** keep it on, with **Confirm email** on. Leave **Anonymous sign-ins** off.
   - **URL Configuration:** set the Site URL to `https://<your-domain>` and add `https://<your-domain>/**` to the redirect URLs.
   - **Emails → SMTP Settings:** add your own email sender (for example Resend, Brevo or Amazon SES). Supabase's built-in sender only allows a few emails an hour, which is not enough for sign-ups.
   - Optional: add the **Google** provider with your OAuth client ID and secret.
3. Deploy to Vercel with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_SITE_URL`, plus the push variables (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`). Then run `PUSH_URL=https://<your-domain>/api/push npm run push:setup` once with those same values and your project's `SUPABASE_URL`.
4. Before launch, have the privacy policy and terms (in `src/app/privacy` and `src/app/terms`) reviewed and add a contact email.

## Working with AI agents

The repo is set up for any AI coding agent and for [OpenSpec](https://openspec.dev/docs). Agree on a change in plain words first, then let the agent build it.

```bash
npm install                                 # also turns on the commit checks
npm install -g @fission-ai/openspec@2.4.2   # once per computer; needs Node 22.20+
```

Open this folder in your agent and trust it if asked. Then:

1. `/openspec-explore` to think an idea through, or `/openspec-propose add-dark-mode-switch` to get a proposal, specs, design and task list in `openspec/changes/`. In Codex, type `$` instead of `/`.
2. Read the proposal and ask for changes.
3. `/openspec-apply-change` builds it. `/openspec-archive-change` folds the result into `openspec/specs/`.

`openspec view` shows specs and changes in the terminal. `openspec/ROADMAP.md` lists what is proposed, what waits and why.

| Agent | Rules | Skills | Local tools (MCP) | Commit checks |
|---|---|---|---|---|
| Claude Code | `CLAUDE.md`, which loads `AGENTS.md` | `.claude/skills` | `.mcp.json` | yes |
| Codex | `AGENTS.md` | `.agents/skills` | `.codex/config.toml` | yes |
| Cursor | `AGENTS.md` | `.agents/skills` | `.cursor/mcp.json` | yes |
| GitHub Copilot | `AGENTS.md` | `.agents/skills` | `.vscode/mcp.json`; the CLI uses `.mcp.json` | yes, once `npm install` has run |
| Gemini CLI | `AGENTS.md`, set in `.gemini/settings.json` | `.agents/skills` | `.gemini/settings.json` | yes |
| OpenCode, Windsurf | `AGENTS.md` | `.agents/skills` | add them in the tool's own settings | yes |
| Others | `AGENTS.md` | `AGENTS.md` lists them | add them in the tool's own settings | yes |

Edit skills in `.agents/skills/`, then run `npm run skills:sync` to update the Claude Code copies. The `openspec-*` ones are generated; `openspec update` overwrites edits to them.

Claude Code also has checks that run during an edit, a list of allowed commands, and a separate reviewer for migrations (`.claude/`). Other agents get the same rules in writing and the same check at commit time.

## Project layout

```
src/app/              pages (App Router); (app)/ holds the signed-in pages
src/app/actions/      server actions for auth, profile, jams, social, messages, admin
src/components/       UI components (PoemCard, ChatRoom, LineComposer, …)
src/lib/              Supabase clients, session helpers, forms and syllable counting
supabase/migrations/  database schema, functions and row-level security
tests/                unit, database-rule and Playwright tests
```

## Running at scale

Kavijam is set up so one busy feed doesn't mean one busy database:

- **Feed:** open feeds ask `/api/feed/latest` every 10 seconds instead of holding a live database connection. That answer and the "For you" pages (`/api/feed`) are cached for 10 seconds and marked so a CDN can serve them to everyone. Finishing a poem in the app clears the cache, so its writers see it at once.
- **Counts:** like, comment and unread counts are stored on the poem and profile by database triggers, never counted per view.
- **Live updates:** chat, comments, new lines and badges use targeted broadcast topics sent by the database (`user:<id>`, `chat:<id>`, `comments:<jam>`, `lines:<jam>`). They carry only ids; screens read the row through the normal access rules.
- **Push:** notifications wait in a queue; a scheduled job wakes `/api/push` every 5 seconds while anything is waiting, and it sends up to 500 at a time.
- **Sign-in check:** the proxy uses `getClaims()`, which checks the token locally once the project uses JWT signing keys (turn them on in the Supabase dashboard under Auth). Public cached endpoints skip it.
- **Monitoring:** `/api/health` reports database reachability and time, for an uptime monitor. Server errors are logged as one JSON line each.
- **Load test:** `npm run load-test -- --users 10000 --seconds 120 --url https://your-staging-app` against a test copy, never the live app.

Hosted settings to check before launch: a CDN in front of the app (Vercel does this), enough app instances, the database size (see the scaling plan), and, for any direct database connection such as scripts, the Supabase connection pooler (port 6543). The app itself talks to the database through Supabase's API, which pools connections already.

### Phase 3 notes

- **Quick match** (`quick_match` in the database) locks each candidate jam with `SKIP LOCKED`, so many people can tap Jam now at once without waiting on each other or overfilling a jam.
- **Photos** are shrunk to 1080 px JPEG in the browser and served from the `jam-photos` storage bucket (put a CDN in front, which Supabase does on hosted projects).
- **Share images** (`/api/poems/<id>/image`) are drawn on request and marked cacheable for a day. Keep a CDN in front of the app so each poem is drawn about once.
- **Editors' picks** are cached for a minute and refreshed as soon as an admin changes them.
- **@mentions** become notifications in the database and go out through the push queue.

### Phase 4 notes

- **Karma** is never added on the tap itself. Lines, loves, comments and picks add a row to a ledger, and a background job (`kavijam-rewards`, every 30 seconds) adds the points up in batches and hands out badges. Locally it handles about 40,000 events a second.
- **Streaks** follow each poet's own midnight. The app saves their time zone from the browser.
- **Weekly challenges** start every Monday (UTC). If no admin sets one, a built-in prompt is used. The `kavijam-challenges` job crowns last week's most loved poem.
- **Moods** are counted on the poem when a reader picks one, so feeds never count votes.
- **Circles** are private: their jams, lines, comments and chat are visible only to members. Each circle's chat has its own broadcast topic.

### Phase 5: paid extras (Stripe)

Writing and reading stay free. Payments are off until `STRIPE_SECRET_KEY` is set.

1. In Stripe, turn on the **customer portal** for managing Plus.
2. Add a webhook endpoint at `https://<your-site>/api/stripe/webhook` for: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
3. Locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

Prices are set in `src/lib/pay.ts` (no products to create in Stripe). Paid print and book orders show up at `/admin/orders` with a 300 dpi print file, to send to a print partner.
