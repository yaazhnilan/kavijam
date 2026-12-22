# Design

## Context

Colours are CSS variables in `src/app/globals.css`; Plus themes override `--paper` and the accent. Reduced motion is handled for hearts, cards, skeletons and the caret, but not the spinner or smooth scrolling. `<html lang="en">` is the only language mark. `LiveTyping` wraps the changing draft in `aria-live`, so each update can be read out.

## Goals / Non-Goals

**Goals:** WCAG 2.1 AA for the main flows, kept by tests.

**Non-Goals:** redesigning screens.

## Decisions

- **Change the variables, not the components.** `--muted` and `--ok` get darker in light mode until they pass on `--paper`, `--paper-2` and `--card`, with every theme. A unit test computes the ratios from the CSS, so a new theme can't fail quietly.
- **One `:focus-visible` rule** for links, buttons and tabs, using `--ink`. The marigold used on fields today is about 1.7 to 1 on the light page, too weak for an outline.
- **`lang` on poem titles, lines and prompts** from `jam.language`, through one helper. `mixed` gives an empty one: with none, the poem would inherit the page's English. Fonts are chosen by script, so the look doesn't change.
- **Typing**: announce "<name> is writing" once and hide the changing draft from the announcement.
- **`@axe-core/playwright`** as a development package, run on the main screens in light and dark. It finds roughly the mechanical problems; keyboard and 200 percent text get their own browser tests.
- **`prefers-contrast: more`** strengthens `--rule`, `--muted` and `--ink-soft` in one block.

## Risks / Trade-offs

- [The look moves slightly from Figma] → show the owner before and after pictures of the feed and a jam.
- [Automatic checks miss real problems] → one pass by hand with VoiceOver or TalkBack before finishing, reported as done or not done.

## Migration Plan

No database change. It ships with a normal release and can be rolled back by itself.
