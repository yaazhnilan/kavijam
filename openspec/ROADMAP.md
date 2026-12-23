# What could come next

Every planned item that isn't built, and where it came from. Nothing here is approved until the owner says so. Sources: the v2 plan of 6 December 2026, the v1 plan, `README.md`, and the notes left when each phase was finished.

## Proposed or built

In the order we suggest building them. The source column says which are built. Each has a folder in `changes/`.

| Change | What people get | Source |
|---|---|---|
| `accessibility-pass` | Text and controls everyone can read and use | v2 plan, phase 4; built, by-hand screen reader check still to do |
| `private-live-drafts` | The line being typed stays with the people allowed to see it | security review of 22 December 2026; built |
| `write-lines-offline` | A line survives a lost connection | v2 plan, phase 4; not built |
| `circle-leaderboard` | Who wrote most in the circle this month | v2 plan, circles; not built |
| `photo-for-each-line` | A photo with your own line | v2 plan, phase 3; only one photo per poem was built |
| `print-partner` | Prints ordered and tracked without handwork | v2 plan, phase 5; orders are handled by hand |
| `circles-plan` | Larger paid circles with helpers | v2 plan, phase 5; not approved that round |

## Waiting on purpose

| Item | Why it waits | Source |
|---|---|---|
| Translation beside the poem | Decided: after there are paying users | v2 plan, `README.md` |
| Voice readings | Decided: after there are paying users | v2 plan |
| App store apps | Decided: the web comes first | v2 plan |
| AI co-writer | On hold | v2 plan, `README.md` |
| Tips for poets | Removed on purpose | v2 plan, phase 5 |

## Ideas without a proposal

- Photo library for Plus: needs pictures we are allowed to use (v2 plan).
- Questions about why you write and favourite moods when joining (v2 plan; joining was built with other steps).
- Checking the metre of a venba (v1 plan).
- A better filter for unkind words, also in messages (`src/lib/profanity.ts`).

## Needed before a public launch

- Someone qualified reviews the terms and privacy drafts, and a contact address is added.
- An error tracker is connected (`src/instrumentation.ts`).
