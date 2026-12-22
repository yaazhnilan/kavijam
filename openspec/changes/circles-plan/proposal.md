# Proposal

## Why

Schools, writing clubs and companies need larger circles and people to look after them. The v2 plan (6 December 2026) lists a paid Circles plan at $2 per member a month and says it "needs moderation tools first". It was left out of the phase 5 round.

## What Changes

- A circle's owner can buy seats for that circle, by card through Stripe, at $2 a seat each month.
- A paid circle holds as many poets as it has seats, from 10 to 500. Members pay nothing.
- The owner can name helpers, who can remove members, messages, lines and comments inside that circle.
- Members can report something to the circle's owner and helpers. Reports to Kavijam still work.
- If payment stops, everyone and every poem stays. Nobody new can join while the circle is over 50.

**Free circles keep everything they have today.**

**Out of scope:** single sign-on, invoices by bank transfer, accounts for children under 13, and several circles in one subscription.

## Capabilities

### New Capabilities
- `circles-plan`: seats, payment, helpers and moderation in paid circles

### Modified Capabilities
- `circles`: how many poets a circle can hold

## Impact

New tables, Stripe events, the join rule and the circle pages. Works as "switched off" without a Stripe key.

## Questions for the owner

1. Keep $2 a seat? **Recommended: yes,** with 10 seats as the smallest order.
2. May schools use it? **Recommended: yes, for 13 and older only,** the same as now. Younger children need parental consent and legal advice.
3. Build it now? **Recommended: wait** until a real group asks for it. The free helper tools could come first.
