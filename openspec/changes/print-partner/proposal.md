# Proposal

## Why

Poets can already pay for a card, poster or framed print, but someone has to download the file, order it from a printer and type in the tracking number. The v2 plan (6 December 2026) says "print partner builds the files; orders go through a queue". Phase 5 shipped with orders handled by hand.

## What Changes

- A paid card, poster or framed print goes to a print company by itself.
- The buyer sees "being printed" and "shipped" with tracking, without anyone typing it.
- If sending fails, the order stays on the admin page with the reason, and can be sent again or handled by hand.
- Without a partner key, everything works by hand as today.

**Out of scope:** printed yearly books, which need a print-ready file the app can't make yet; new products or prices; automatic refunds.

## Capabilities

### New Capabilities
- `print-fulfilment`: sending paid prints to a print company and following them

### Modified Capabilities

None.

## Impact

Orders table, one scheduled job, two server routes, admin orders page, and the privacy page, because the buyer's name and address go to the print company.

## Questions for the owner

1. Which company? **Recommended: try Prodigi first.** Its help pages describe a test mode without charges, protection against double orders, and order updates. I could not confirm our three products, their prices or an A6 card. Gelato is the alternative.
2. Who opens the account? **You,** because it needs your card. I need only the test key to start.
3. Send at once or wait? **Recommended: wait one hour,** so a mistaken order can still be cancelled.
