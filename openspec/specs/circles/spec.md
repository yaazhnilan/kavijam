# circles Specification

## Purpose

Private groups of poets with their own jams and chat.

## Requirements

### Requirement: Starting a circle
An active poet SHALL be able to start two circles for free, and more with Kavijam Plus.

#### Scenario: Third circle without Plus
- **WHEN** a poet who already owns two circles and has no Plus starts another
- **THEN** it is refused, with a message that Plus lifts the limit

### Requirement: Joining a circle
An active poet SHALL join a circle with its invite code. A circle SHALL hold at most 50 poets. A poet who blocked the owner, or was blocked by them, SHALL NOT be able to join.

#### Scenario: Valid code
- **WHEN** a poet enters a circle's code in upper or lower case
- **THEN** they become a member

#### Scenario: Full circle
- **WHEN** a poet tries to join a circle with 50 poets
- **THEN** they are told it is full

### Requirement: Circle privacy
A circle, its jams, their lines and comments, and its chat SHALL be visible only to its members. Its jams SHALL NOT appear in quick match, public feeds, editors' picks or challenge results, and SHALL NOT be printable.

#### Scenario: Outsider looks for a circle jam
- **WHEN** a poet outside the circle opens or tries to join one of its jams
- **THEN** the jam and its lines are not shown, and joining is refused

#### Scenario: Poet who left or was removed
- **WHEN** a poet leaves the circle or the owner removes them
- **THEN** they can no longer see, write in, invite to or hear about the circle's jams, and their seat in open ones is free

### Requirement: Circle jams
Any member SHALL be able to start a jam in the circle, and the other members SHALL be notified.

#### Scenario: New circle jam
- **WHEN** a member starts a jam in the circle
- **THEN** every other member gets a notification

### Requirement: Leaving a circle
A member SHALL be able to leave, and the owner SHALL be able to remove others or delete the circle. The owner SHALL NOT be able to leave their own circle.

#### Scenario: Owner tries to leave
- **WHEN** the owner tries to leave
- **THEN** they remain a member
