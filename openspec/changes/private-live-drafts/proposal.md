# Proposal

## Why

The line a poet is typing is sent to everyone viewing the jam over an open channel. Anyone who knows a jam's id can listen to it, without signing in, and can send fake drafts in another poet's name. This includes the private jams of circles. The ids are easy to get, because the list of who sits in which jam is readable by everyone, circle jams included. Found in the security review on 22 December 2026.

## What Changes

- Only signed-in people who can see a jam can see its drafts and who is there. For a circle's jam, that means the circle's poets.
- Only the poets in an open jam can send drafts.
- Who sits in a circle's jam is shown only to that circle.

Nothing looks different to the people who were meant to see it.

**Out of scope:** the other live signals (new line, new comment, new message). They carry only ids and positions, never words.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `live-jams`: who may see and send drafts
- `circles`: who sits in a circle's jams is private too

## Impact

One migration (rules on Supabase's live messages, and on `jam_members`), and `src/lib/typing.ts`. No screen changes.

## Questions for the owner

None. Mani approved fixing this on 23 December 2026.
