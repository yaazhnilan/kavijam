# Design

## Context

`join_circle` has 50 written into it. `circle_members.role` is `owner` or `member`. The Stripe webhook treats **every** subscription event with a `user_id` as Plus and writes it to `subscriptions`, which holds one row per person.

## Goals / Non-Goals

**Goals:** circle payments can't touch Plus; helper powers are checked in Postgres.

**Non-Goals:** a general roles system.

## Decisions

- **A separate table, `circle_plans`** (one row per circle: Stripe ids, seats, status, period end), readable by the circle's owner and written only by the service role. Reusing `subscriptions` would mix it with Plus.
- **The webhook branches on `metadata.kind` first.** Circle subscriptions carry `kind: "circle"` and `circle_id`. Existing Plus subscriptions have no kind and stay Plus. This is tested with old and new events.
- **One Stripe price with a quantity**, changed through the server action after checking the member count. Stripe works out part months.
- **`circle_seats(p_circle)`** returns the paid seats while the plan and its grace period last, otherwise 50. `join_circle` is replaced to use it and keeps its row lock, active and block checks. A paid circle can have fewer than 50 seats, so moving to paid never lowers the limit below 50.
- **`role` also allows `helper`.** `is_circle_helper(p_circle)` is true for the owner and helpers of a circle with a live plan. Removal goes through functions that check it; the "leave or remove" and "remove own circle message" policies are replaced to include helpers but never the owner's row.
- **The "mark circle read" policy lets members update their own row**, so a trigger must stop them from changing `role`. This is needed before any helper role exists.
- **`reports.circle_id`**, set by the server function that files the report, never by the app. The policy for reading reports adds circle helpers, except for reports about the owner or helpers.

## Risks / Trade-offs

- [A helper abuses the tools] → actions are logged with who and when, and the owner can undo the role.
- [Large circles are chatty] → one channel per circle stays; load test 500 members before release.
- [Sales tax differs by country] → needs Stripe Tax or advice before live keys are used.

## Migration Plan

One migration for tables, functions and policies, applied before the app release. Existing circles stay free at 50. The webhook must be deployed before the plan is offered for sale. To stop selling, hide the button; paid circles keep working.
