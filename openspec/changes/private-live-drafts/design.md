# Design

## Context

`src/lib/typing.ts` uses one public Realtime channel per jam, `typing:<jam id>`, for drafts (broadcast) and who is there (presence). Public channels have no access rules. `jam_members` has a select policy of `using (true)`.

## Goals / Non-Goals

**Goals:** the database decides who receives and sends drafts.

**Non-Goals:** making the id-only channels private.

## Decisions

- **Private channel, same name.** Supabase checks `realtime.messages` policies when someone joins a private channel. A public channel with the same name is separate and hears nothing from it.
- **Receiving** needs `can_see_jam`. **Being there** (presence) needs the same and an active account. **Sending a draft** also needs a seat in the open jam and an active account.
- **Rejoin when a visitor takes a seat.** Permissions are decided at joining, so the channel is closed and opened again when someone becomes a member.
- **`jam_members` follows `can_see_jam`**, as lines and comments already do.

## Risks / Trade-offs

- [Someone removed from a circle while a jam is open on their screen] → Supabase keeps the decision until they reconnect or their sign-in is refreshed, up to an hour. They can't join again after that.
- [A poet in the jam can still send a draft under another pen name] → only to a jam they sit in, and drafts are never stored.

## Migration Plan

Apply the migration, then release the app. If the app goes first, only live typing stops until the migration is applied. People with the old app open keep the old channel until they reload.
