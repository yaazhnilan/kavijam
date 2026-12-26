---
name: kavijam-ui
description: Kavijam's look and screen conventions. Use when building or changing any page, component, style, icon or wording people see in the app.
---

# Kavijam screens

The owner asked for screens that are **simple and neat, not flooded with words**, and that don't look like every other app. When unsure, take something away.

## Look

- Use the tokens in `src/app/globals.css` (`bg-paper`, `bg-card`, `text-ink`, `text-ink-soft`, `text-muted`, `border-rule`, `text-danger`, `text-ok`), never raw colours. They switch for dark mode and for the Plus themes.
- The page is plain white (deep navy in dark mode) with fountain-pen blue ink. `--marigold` is the one accent: the main action, today's prompt, and the line that is open to write. One `btn-primary` per screen. Text on it is `on-marigold`; accent-coloured text is `marigold-ink`.
- Two fonts from one family: poems, titles and `h1`/`h2` in Alegreya (`font-serif`), everything else in Alegreya Sans.
- Poems sit straight on the page with no box round them. Lines still to be written show as ruled blanks (`blank-line`), the next one in marigold. Boxes (`sheet`, `card`) are for forms and settings, flat on `paper-2` with no shadow or border.
- No labels in capitals above headings.
- Reuse what exists before adding a class: `btn`, `btn-primary`, `btn-ink`, `btn-ghost`, `btn-danger`, `field`, `label`, `chip`, `card`, `sheet`, `icon-btn`, `poet-letter`, `line-field`, `skeleton`.
- `PoemCard` and `PoemLines` show poems everywhere. Don't build another poem card.
- Icons are small inline SVGs with a 1.8 stroke.

## Words

Short, warm and plain, in sentence case: "Join", "Line 2 of 3 is open", "Please keep it kind. Try different words." One line of help at most. Say "poet" and "jam", not "user" and "session".

## Behaviour

- Pages for signed-in people start with `requireProfile()`.
- Forms post to server actions in `src/app/actions/`, which finish with `fail(message)` or `back(note)`. Likes and saves update at once and roll back on error.
- Phone first: check at 412 px wide, then wider. Tap targets are at least 36 px.
- Buttons with only an icon need an `aria-label`; toggles need `aria-pressed`; people's text needs `dir="auto"`.
- Animations stop under `prefers-reduced-motion`.
- Bots are always labelled as bots.

## Before you finish

Look at the screen in light and dark, with an empty state, a long pen name, and a poem in a non-Latin script. If the page can show a photo card, check that text stays readable on it.
