# search Specification

## Purpose

Finding poets and finished poems by the words in them.

## Requirements

### Requirement: Finding poets
Search SHALL find poets by part of their pen name or display name, from 2 characters, up to 30 results. It SHALL leave out the searcher, suspended people, people who haven't finished joining, and anyone in a block with the searcher.

#### Scenario: Blocked poet
- **WHEN** a poet searches for someone who blocked them
- **THEN** that person isn't in the results

### Requirement: Finding poems
Search SHALL find finished poems outside circles by any part of a title or line, in any script, up to 30 results, and SHALL filter by language on request. Symbols such as % and _ SHALL be treated as ordinary characters.

#### Scenario: Word in Tamil
- **WHEN** a reader searches for a word in Tamil script
- **THEN** finished poems with that word are found

#### Scenario: Circle poem
- **WHEN** a member searches for words from their circle's poem
- **THEN** the poem isn't in the results
