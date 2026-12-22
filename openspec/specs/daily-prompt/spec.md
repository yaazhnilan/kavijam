# daily-prompt Specification

## Purpose

One prompt a day for poets who want somewhere to start.

## Requirements

### Requirement: Today's prompt
Every poet SHALL see one prompt for the day, changing at midnight in their own time zone. Tapping it SHALL open a new jam with the prompt filled in. Without a known time zone, UTC SHALL be used.

#### Scenario: Midnight where the poet is
- **WHEN** it turns midnight in the poet's time zone
- **THEN** the next page they open shows a new prompt

### Requirement: Jams on today's prompt
The feed SHALL say how many open jams use today's prompt, and the jams page SHALL list them first.

#### Scenario: Two jams on the prompt
- **WHEN** two jams the poet can see are open on today's prompt
- **THEN** the feed says so and links to them
