# Tasks

## 1. Before code

- [ ] 1.1 With the owner's test key, confirm the product codes, prices, file sizes, countries and update format for the three products, and write them into design.md. Stop and ask if one is missing

## 2. Database

- [ ] 2.1 Add the migration, and cases in `tests/db/payments.test.ts`: due after an hour, claimed once, refunded not claimed, books not claimed, buyers can't read errors. Verify with `npm test` against local Supabase, none skipped
- [ ] 2.2 Follow the `rls-review` skill for the migration and fix what it finds

## 3. Sending and following

- [ ] 3.1 Add the partner file and the sending route, and test success, refusal, timeout and retry against a fake partner
- [ ] 3.2 Add the update route and the daily look-up, and test that a made-up update changes nothing
- [ ] 3.3 Draw A3 files at 300 dpi and verify their pixel size

## 4. Screens

- [ ] 4.1 Show state, reason and "send again" on the admin page. Verify in the browser as admin and as a poet
- [ ] 4.2 Update the privacy draft and README, and mark the privacy text for the owner's review

## 5. Finish

- [ ] 5.1 Send one order of each product in the company's test mode and follow it to shipped
- [ ] 5.2 Run the `verify` skill and match each scenario to a test
