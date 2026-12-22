# moods Specification

## Purpose

How a finished poem felt to its readers, and to a poet over time.

## Requirements

### Requirement: Giving a mood
An active poet SHALL be able to say how a finished poem felt: joy, calm, love, longing, sorrow or wonder. Each reader SHALL have one mood per poem, which they can change or take back. Who chose which mood SHALL stay private.

#### Scenario: Changing it
- **WHEN** a reader changes their mood from calm to joy
- **THEN** calm goes down by one and joy goes up by one

### Requirement: A poem's mood
A poem SHALL show the mood most readers gave it, with the share of each mood on its own page.

#### Scenario: No moods yet
- **WHEN** nobody has given a poem a mood
- **THEN** no mood is shown beside its title

### Requirement: A poet's moods
A profile SHALL show the mix of moods across the poet's finished poems, leaving out circle poems. With Plus, a poet SHALL also see their own moods month by month for the last 12 months.

#### Scenario: Circle poem
- **WHEN** a circle poem by the poet is given a mood
- **THEN** the mix on their profile doesn't change
