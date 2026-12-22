# Tasks

## 1. Database

- [ ] 1.1 Add the migration, and cases in `tests/db/`: line with a photo, someone else's upload, wrong turn, removing as writer, admin and other member, account deletion, circle outsider. Verify with `npm test` against local Supabase, none skipped
- [ ] 1.2 Follow the `rls-review` skill for the migration and fix what it finds

## 2. Writing

- [ ] 2.1 Add the photo button to the line box and pass the photo with the line. Verify with a browser test that adds one
- [ ] 2.2 Update types and queries, and verify types and existing tests pass

## 3. Reading

- [ ] 3.1 Show photos with their lines on the poem page, cards and swipe view, in light and dark, right-to-left too. Send the owner pictures
- [ ] 3.2 Add removal for the writer and for admins from a report, and verify in the browser as both

## 4. Finish

- [ ] 4.1 Compare the size and speed of the feed's first page with and without photos
- [ ] 4.2 Run the `verify` skill and match each scenario to a test
