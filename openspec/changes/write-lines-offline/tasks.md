# Tasks

## 1. Database

- [x] 1.1 Add a migration with `add_line_at`, and cases in `tests/db/rules.test.ts`: right position, position taken, same line sent twice, not a member, suspended, circle left. Verify with `npm test` against local Supabase, none skipped
- [x] 1.2 Follow the `rls-review` skill for the migration and fix what it finds

## 2. Keeping words

- [x] 2.1 Add a small draft store (save, read, clear, expire after 7 days) and verify with unit tests, including storage being unavailable
- [x] 2.2 Use it for the line box on the jam page (`LineBox`, around `LineComposer`), and clear it after a line is added and on sign-out. Verify in the browser test by reloading a half-written line

## 3. Waiting lines

- [x] 3.1 Send through `add_line_at` from the server action. Verify the existing jam browser test still passes
- [x] 3.2 Show "Waiting to send" with Edit and Discard, and send on reconnect and on open. Verify with a browser test that goes offline, adds a line and comes back
- [x] 3.3 Show the new line and the poet's words when the position was taken. Verify with a three-poet browser test, since a poet can't write twice in a row

## 4. Finish

- [x] 4.1 Run the `verify` skill and match each scenario to a test
