---
name: verify
description: Checks to run before saying Kavijam work is finished, committed or ready for review, and how to report them honestly.
---

# Verify

Run what the change can affect, cheapest first. Fix a failure before moving on, and re-run only what failed.

1. `npx eslint` and `npx tsc --noEmit`, for any code change.
2. `npm test`. Read the summary: if tests were **skipped**, local Supabase isn't running and no database rule was checked. Start it with `npx supabase start` when the change touches migrations, server actions, payments or anything about who can see or do what.
3. `npm run build`, for changes to pages, routes, config or dependencies.
4. `npm run test:e2e`, for changes to a flow it covers: sign-up, writing a jam, the feed, search, comments, circles, paid pages. It needs the build and local Supabase.
5. `openspec validate --all --strict`, for changes in `openspec/`.
6. For anything visible, open the screen on a phone-sized page in light and dark.

If the work belongs to an OpenSpec change, go through each scenario in its specs and point to the test or the check that covers it.

Report what ran, what failed and what couldn't run here. Don't call skipped tests passing, and never skip or loosen a test to get a green result.
