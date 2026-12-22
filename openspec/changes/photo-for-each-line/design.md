# Design

## Context

`jams.photo_path` holds the single photo, set by `set_jam_photo`. Files are in the public `jam-photos` bucket under the uploader's id, already shrunk to 1080 pixels by `PhotoPicker`. Lines are written only by `add_line(p_jam, p_body)`, first defined in `20261129000001_init.sql`. `create_jam` can also write line 1.

## Goals / Non-Goals

**Goals:** a photo and its line are saved together or not at all; feeds stay as cheap as now.

**Non-Goals:** a new storage bucket or image service.

## Decisions

- **`lines.photo_path`**, with the same format check as `jams.photo_path`. A separate table would add a join to every feed page.
- **Replace `add_line` with one that has `p_photo text default null`.** The two-argument version is dropped in the same migration, since two versions would make the API call ambiguous. Existing callers, including the bots, keep working through the default. Every current check is copied from the newest definition, and grants are set again. It checks that the photo's folder is the caller's id.
- **The first line written while starting a jam has no photo.** The starter adds the jam's photo there already.
- **`remove_line_photo(p_line)`** for the writer or an admin. `admin_remove_line` and `delete_my_account` are replaced so they also clear the path.
- **`JAM_SELECT` gains `photo_path` on lines**, so no extra request per card. Images load lazily with a fixed height, so the page doesn't jump.

## Risks / Trade-offs

- [The bucket is public: someone who already has a photo's address can open it, also for circles] → this is true of circle photos today. Addresses are random and only given to people who can see the poem. A private bucket would be its own change.
- [Unkind pictures] → reports on the line cover its photo, and admins can remove just the photo. There is no automatic picture check.
- [Heavy pages on slow phones] → lazy loading, and the feed's first page is measured before and after.
- [Clearing the path leaves the file] → the server action deletes the file as well.

## Migration Plan

One migration: the column, the new `add_line`, `remove_line_photo`, and the two replaced functions. Existing lines get no photo and don't change. Apply it before the app release; the old app keeps working because the new argument has a default. If `write-lines-offline` is built first, `add_line_at` needs the same argument.
