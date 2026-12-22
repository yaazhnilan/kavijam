# Design

## Context

`orders` goes pending, paid, in_production, shipped through the Stripe webhook and the admin page, and `notify_order` tells the buyer. The print file comes from `/api/poems/<id>/image?size=print`, 2480 by 3508 pixels for every size. That is A4 at 300 dpi; on A3 it is about 212 dpi. The push queue already shows the pattern of a database job waking a server route.

What is known about Prodigi comes from its [help page](https://www.prodigi.com/faq/print-api/), read on 22 December 2026. Its full API reference could not be read here, so field names and product codes must be confirmed in task 1.1.

## Goals / Non-Goals

**Goals:** exactly one print per paid order; every failure visible.

**Non-Goals:** supporting several print companies at once.

## Decisions

- **A small interface in `src/lib/print-partner.ts`** with three calls: send, look up, cancel. Only that file knows the company, so changing it later is one file.
- **A scheduled job claims due orders** with a function like `claim_push_batch`, and wakes `/api/print` with a shared secret. Sending inside the Stripe webhook would tie payment to the print company being up.
- **Our order id is the idempotency key**, so a retry after a lost answer can't print twice.
- **Updates are only a hint.** The help page doesn't say whether updates are signed, so the route takes just the order id and looks the order up with our key. A daily look-up covers missed updates.
- **New columns on `orders`**: `partner_order_id`, `partner_error`, `sent_at`, `attempts`. Buyers can read their own order row, so the error goes in a private table instead of on the order. After five failures it waits for an admin.
- **A larger file for A3**, so posters are drawn at 300 dpi.

## Risks / Trade-offs

- [The company lacks one of our products or it costs more than we charge] → checked in 1.1 before any code; the owner decides.
- [Names and addresses go to another company] → send only what is needed and update the privacy page before switching on.
- [Print quality] → order one real sample of each product before opening it to everyone. This costs money, so the owner approves it.

## Migration Plan

One migration adds the columns, the private table and the job. Paid orders already waiting stay by hand: only orders paid after the switch-on date are sent. Taking the key away returns to handling by hand.
