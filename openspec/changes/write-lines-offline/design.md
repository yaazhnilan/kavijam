# Design

## Context

`LineComposer` keeps the text in React state only, and `addLine` in `src/app/actions/jams.ts` calls `add_line(p_jam, p_body)`. That function checks membership, turn and status, but doesn't know which position the poet was looking at. The service worker caches no pages.

## Goals / Non-Goals

**Goals:** no lost words, no line in the wrong place, no double line.

**Non-Goals:** a general offline queue for other actions.

## Decisions

- **A new function, `add_line_at(p_jam uuid, p_body text, p_position int)`.** It locks the jam row, then compares the next position with `p_position`. If they match it calls the existing `add_line`, so every current rule still applies. It also checks `can_see_jam`, because `add_line` looks only at who joined the jam, not whether they are still in its circle. If the caller already wrote the same words at that position it returns quietly, which makes a retry safe. Otherwise it raises "someone else wrote this line first". Checking only in the app would leave a gap between looking and sending. `add_line` itself doesn't change.
- **Local storage on the device**, keyed by user id and jam id, holding text, position, time and whether it is waiting. IndexedDB is more than one short string needs.
- **Send on the `online` event and when the app opens**, instead of the Background Sync API, which Safari doesn't support.
- **The blocked-words check stays in the server action**, which sends the line through `add_line_at`.

## Risks / Trade-offs

- [Private browsing may refuse storage] → writing works as today, without keeping drafts.
- [`online` can fire before the network really works] → a failed try leaves the line waiting, and the next one retries.
- [A shared device] → drafts are cleared on sign-out and never shown to another user id.

## Migration Plan

One new migration that only adds the function, revokes it from `public` and `anon`, and grants it to `authenticated`. It touches no existing poems. Apply it before the app release. The old app keeps using `add_line`, so rolling the app back is safe.
