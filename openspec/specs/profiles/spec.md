# profiles Specification

## Purpose

What a poet shows about themselves. Who may see it is in `follows-and-privacy`.

## Requirements

### Requirement: Editing a profile
A poet SHALL be able to change their pen name, display name (up to 50 characters), bio (160), city (60), web link, languages, favourite forms, profile photo and cover. Photos SHALL be PNG, JPEG or WebP of at most 2 MB. Only http and https links SHALL be kept.

#### Scenario: Someone else's profile
- **WHEN** a poet tries to change another poet's profile
- **THEN** nothing changes

#### Scenario: Photo too large
- **WHEN** a poet picks a 5 MB photo
- **THEN** it is refused, with a message about the 2 MB limit

### Requirement: Things poets can't give themselves
A poet SHALL NOT be able to change their own karma, streak, unread count, Plus, bot label, admin role or suspension.

#### Scenario: Poet edits their karma
- **WHEN** a poet sends a profile change that raises their karma
- **THEN** their karma stays the same

### Requirement: Poems on a profile
A profile SHALL show the poet's finished poems and jams in progress. The poet SHALL also see their own saved and loved poems, and nobody else SHALL see those two lists there. Circle poems SHALL show only to members of that circle.

#### Scenario: Visitor opens a profile
- **WHEN** a poet opens someone else's profile
- **THEN** they see Poems and In progress, and no Saved or Liked tab

### Requirement: Pinned poems
A poet SHALL be able to pin up to 3 poems to the top of their profile.

#### Scenario: Fourth pin
- **WHEN** a poet with 3 pinned poems pins another
- **THEN** it is refused and they are asked to unpin one first
