# Design

## Context

Circle jams carry `circle_id`. Karma is one total per person in `profiles.karma`, with a private ledger that doesn't record the circle.

## Goals / Non-Goals

**Goals:** a correct count that needs no new background job.

**Non-Goals:** changing karma.

## Decisions

- **Count from lines and jams when asked**, in `circle_board(p_circle uuid, p_month date)`: a `security definer` function that first checks `is_circle_member`. With 50 members and `jams_circle_idx` this is a small query. A stored score would need triggers for every line and removal.
- **Lines count by when they were written, poems by when they finished**, so points land in the month the thing happened.
- **`circles.show_board boolean not null default true`.** The existing "owner edits circle" policy already limits who can change it. The function returns nothing while it is off.
- **Lines removed by a moderator still count.** The row stays, and taking points away would point at the person.

## Risks / Trade-offs

- [Someone writes many short lines to win] → turn rules already stop two lines in a row, and there is no prize.
- [Paid circles may be larger later] → measure at 500 members if `circles-plan` is built.

## Migration Plan

One migration that adds the column and the function, revoked from `public` and `anon`. Existing circles show a board from past poems at once. Rolling the app back leaves an unused column.
