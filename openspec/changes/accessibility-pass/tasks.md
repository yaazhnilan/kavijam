# Tasks

## 1. Colour and focus

- [x] 1.1 Add a unit test that computes contrast for text colours on every background and theme, and see it fail on `--muted`
- [x] 1.2 Adjust the colours, add the more-contrast block, and verify the test passes. Save before and after pictures of the feed and a jam
- [x] 1.3 Add the focus outline and skip link, and verify with a keyboard-only browser test that writes a line

## 2. Screen readers

- [x] 2.1 Mark poem text with its language everywhere poems appear, including search, chats and the book. Verify with a unit test for the helper and a browser check on a Hindi poem
- [x] 2.2 Name every control and make tabs, switches and the swipe view report their state. Verify with the automatic check
- [x] 2.3 Announce new lines, messages and errors once, and typing without the draft. Verify by reading the live regions in a browser test

## 3. Size and motion

- [x] 3.1 Fix what breaks at 200 percent text on a phone-sized screen, and verify with a browser test that no page scrolls sideways
- [x] 3.2 Stop the remaining motion when the device asks for less, and verify in the browser with that setting on

## 4. Keep it

- [x] 4.1 Run the automatic check on the feed, a jam, a new jam, a profile, messages and settings in light and dark, with no serious findings
- [x] 4.2 Run the `verify` skill, and report whether the by-hand screen reader pass was done
