# comments-and-mentions Specification

## Purpose

Talking about finished poems, and calling someone's attention with @pen_name.

## Requirements

### Requirement: Commenting
An active poet SHALL be able to comment on a finished poem they can see, with 1 to 500 characters. A poet blocked by the poem's starter, or who blocked them, SHALL NOT. New comments SHALL appear live for others reading the poem.

#### Scenario: Open jam
- **WHEN** a poet tries to comment on a jam that isn't finished
- **THEN** it is refused

#### Scenario: Circle poem
- **WHEN** someone outside the circle tries to read or write comments on its poem
- **THEN** they see none and can't add one

### Requirement: Comments between blocked people
People who blocked each other, in either direction, SHALL NOT see each other's comments.

#### Scenario: Blocked commenter
- **WHEN** a reader has blocked a poet who commented
- **THEN** that comment isn't shown to the reader

### Requirement: Deleting comments
A comment SHALL be deletable by its writer, by any poet of the poem and by admins, and by nobody else.

#### Scenario: Passer-by
- **WHEN** a reader who isn't one of these tries to delete a comment
- **THEN** it stays

### Requirement: Telling the poets
The poem's poets SHALL be notified of a comment, except its writer and anyone in a block with the writer.

#### Scenario: Poet comments on their own poem
- **WHEN** a poet of the poem comments
- **THEN** the other poets are notified and the writer isn't

### Requirement: Mentions
Writing @pen_name in a line or comment SHALL link to that poet and notify them, for up to 5 names. Upper or lower case SHALL NOT matter, and email addresses SHALL NOT count. Nobody SHALL be notified about their own mention or by someone in a block with them. In a circle's jam only its members SHALL be notified.

#### Scenario: Mention by someone I blocked
- **WHEN** a poet I blocked mentions me
- **THEN** I am not notified

#### Scenario: Mention from inside a circle
- **WHEN** a line in a circle jam mentions a poet outside the circle
- **THEN** that poet is not notified
