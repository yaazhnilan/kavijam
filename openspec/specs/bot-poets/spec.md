# bot-poets Specification

## Purpose

Labelled bots that keep jams moving when few people are around. They run only when the owner starts them.

## Requirements

### Requirement: Bots are labelled
A bot SHALL be named as a bot on its profile, and beside each line it wrote for people who hover over the name or use a screen reader. Only the owner's script SHALL be able to mark an account as one.

#### Scenario: Poet marks themselves
- **WHEN** a poet tries to change their bot label
- **THEN** it stays as it was

### Requirement: What bots do
Bots SHALL start jams and add lines to jams that have waited for one, in English, Spanish, French or mixed language and in the quick, haiku, tanka and free forms. They SHALL follow the same turn and seat rules as people, SHALL NOT enter circle jams, and SHALL earn no karma.

#### Scenario: Tamil jam waiting
- **WHEN** a jam in Tamil waits for a line
- **THEN** no bot joins it

### Requirement: No messages with bots
Bots SHALL NOT be messaged.

#### Scenario: Message to a bot
- **WHEN** a poet tries to start a chat with a bot
- **THEN** it is refused
