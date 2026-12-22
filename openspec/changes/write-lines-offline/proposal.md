# Proposal

## Why

A line typed on a train or in a lift is lost when the connection drops. The v2 plan (6 December 2026) lists offline drafts under phase 4 as "write a line offline; it sends when back online", and it was not built in that phase.

## What Changes

- What a poet types in a jam is kept on their device until it is sent.
- Tapping "Add line" without a connection keeps the line as "Waiting to send". It goes by itself when the connection returns and Kavijam is open.
- If someone else wrote that line first, nothing is sent. The poet sees the new line and their own words, and decides.
- The poet can edit or throw away a waiting line.

**Out of scope:** reading poems offline, opening a jam page while offline, starting jams, comments and messages offline.

## Capabilities

### New Capabilities
- `offline-lines`: keeping a poet's unsent line and sending it safely later

### Modified Capabilities

None.

## Impact

One small database function, the box where lines are written, and sign-out. No new service or cost.

## Questions for the owner

1. Should a waiting line send even when Kavijam is closed? **Recommended: no.** iPhones can't do it, and a line sent hours later can surprise the poet.
2. Should kept drafts expire? **Recommended: yes, after 7 days.**
