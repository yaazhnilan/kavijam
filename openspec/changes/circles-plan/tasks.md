# Tasks

## 1. Database

- [ ] 1.1 Add the migration for plans, seats and roles, and cases in `tests/db/`: seat limits, plan ended, member can't change their role or see the plan, block check kept. Verify with `npm test` against local Supabase, none skipped
- [ ] 1.2 Add helper removal and circle reports, with cases for a helper elsewhere, removing the owner, and a report about a helper
- [ ] 1.3 Follow the `rls-review` skill for the migration and fix what it finds

## 2. Payments

- [ ] 2.1 Branch the webhook by kind, and test Plus events with no kind, circle events, repeats and out-of-order ends in `tests/db/payments.test.ts`
- [ ] 2.2 Add buying, changing and cancelling seats, and verify it is refused politely without a Stripe key

## 3. Screens

- [ ] 3.1 Add the plan page for owners and the seat count on the circle page. Verify in the browser as owner and member
- [ ] 3.2 Add helpers, removal and circle reports. Verify in the browser as owner, helper and member

## 4. Finish

- [ ] 4.1 Update the terms and privacy drafts for circle plans and mark them for the owner's review
- [ ] 4.2 Load test chat and joining with 500 members on a test copy
- [ ] 4.3 Run the `verify` skill and match each scenario to a test
