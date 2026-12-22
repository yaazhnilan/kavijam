# live-jams Specification

## Purpose

What poets see of each other while a jam is being written.

## Requirements

### Requirement: Lines appear live
An open jam SHALL show new lines, and the finished poem, to everyone viewing it without a reload.

#### Scenario: Next line
- **WHEN** another poet adds a line
- **THEN** it appears for everyone viewing the jam, and the box to write opens for poets whose turn it now is

### Requirement: Seeing someone write
People viewing an open jam SHALL see the draft of the poet who is writing, and who else is there. Drafts SHALL NOT be stored, and SHALL disappear when the poet adds the line, leaves or goes quiet for about 8 seconds.

#### Scenario: Poet stops
- **WHEN** a poet types half a line and closes the page
- **THEN** the draft disappears for the others and is kept nowhere
