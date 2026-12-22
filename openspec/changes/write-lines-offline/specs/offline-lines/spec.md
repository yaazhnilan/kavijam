# Spec Delta

## Purpose

Keeps the words a poet has typed when the connection drops, and adds them to the jam only if it is still their turn at that line.

## ADDED Requirements

### Requirement: Unsent words are kept
What a poet types in a jam SHALL stay on their device until it is sent, thrown away or 7 days old. It SHALL be visible only to that poet on that device, and removed when they sign out.

#### Scenario: Page closed by accident
- **WHEN** a poet closes a jam after typing half a line and opens it again
- **THEN** their words are still in the box

#### Scenario: Someone else signs in
- **WHEN** the poet signs out and another person signs in on the same device
- **THEN** the other person doesn't see the words

### Requirement: Adding a line without a connection
When a poet adds a line in an open jam page without a connection, the app SHALL keep it as waiting and send it when the connection is back and the app is open. The poet SHALL be able to change it or throw it away until then.

#### Scenario: Connection returns
- **WHEN** a line is waiting, the connection returns and it is still the poet's turn at that line
- **THEN** the line is added once and the waiting note disappears

#### Scenario: Answer lost on the way
- **WHEN** the line was added but the connection dropped before the app heard back
- **THEN** trying again doesn't add it twice, and the poet sees it as added

### Requirement: Never out of place
A waiting line SHALL be added only at the position it was written for. Otherwise it SHALL NOT be sent, and the poet SHALL see why together with their words.

#### Scenario: Someone wrote first
- **WHEN** another poet adds that line while this poet is offline
- **THEN** nothing is sent, and the poet sees the new line above their own words

#### Scenario: No longer allowed
- **WHEN** the poet has left the circle, or been suspended, before the connection returns
- **THEN** the line is refused and nothing is added
