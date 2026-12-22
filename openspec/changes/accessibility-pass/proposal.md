# Proposal

## Why

Some people can't comfortably read or use Kavijam today. The v2 plan (6 December 2026) lists an accessibility pass under phase 4: "screen-reader labels, larger text, reduced motion, high contrast". Labels and reduced motion are partly there; the rest was not built.

Checked on 22 December 2026: the grey small print in the light look has a contrast of about 3.0 to 1 on the page background, and the green about 3.8 to 1. The common standard (WCAG AA) asks for 4.5. Poem lines aren't marked with their language, so a screen reader reads a Hindi poem as if it were English. Buttons and links have no focus style of their own.

## What Changes

- Grey and green small text get darker in the light look and in the Plus themes.
- Everything works with a keyboard, with a clear outline on what is selected and a "Skip to content" link.
- Screen readers hear each poem in its own language, and hear when a line, a message or an error arrives.
- Text set to twice the size on the phone or in the browser still fits.
- People who ask their device for more contrast get stronger lines and text.
- An automatic check in the browser tests keeps it this way.

**Out of scope:** a formal audit or certificate, reading poems aloud, and translating the app's own words.

## Capabilities

### New Capabilities
- `accessibility`: what every screen guarantees to people with low vision, keyboards, screen readers or motion sensitivity

### Modified Capabilities

None.

## Impact

Colours in `globals.css`, shared components, and one new development-only package for the automatic check. No database change.

## Questions for the owner

1. Add a text-size switch in settings? **Recommended: no.** Follow the size people already set on their phone.
2. May the grey get visibly darker than in Figma? **Recommended: yes.** It is the main reason small text is hard to read.
