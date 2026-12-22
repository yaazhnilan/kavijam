# Proposal

## Why

The v2 plan (6 December 2026) describes circles as "private groups with their own jams, chat and leaderboard". Jams and chat were built in phase 4; the leaderboard was not.

## What Changes

- Each circle page shows who wrote the most in the circle this month, with last month's top three below it.
- Points work like karma: 1 for a line and 5 for each poet of a finished poem, counting only that circle's jams.
- The owner can turn it off for circles that don't want a race.

**Out of scope:** a public leaderboard across Kavijam, prizes, and extra karma or badges for winning.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `circles`: adds the monthly leaderboard

## Impact

One database function and one column, and the circle page. Circles have at most 50 poets, so it is counted when the page opens.

## Questions for the owner

1. On or off for existing circles? **Recommended: on,** with a switch for the owner.
2. Count loves and comments too? **Recommended: no.** Counting writing only keeps it easy to understand and hard to game.
