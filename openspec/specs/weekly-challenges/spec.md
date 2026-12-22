# weekly-challenges Specification

## Purpose

One shared prompt a week, with a winner chosen by readers.

## Requirements

### Requirement: A challenge every week
There SHALL be one challenge from Monday to Sunday, UTC. Admins SHALL be able to set next week's title and prompt; otherwise one SHALL come from a built-in list.

#### Scenario: Poet tries to set one
- **WHEN** a poet who isn't an admin tries to set a challenge
- **THEN** it is refused

### Requirement: Entering
A poet SHALL enter by starting a jam for the challenge. Only the jam's starter SHALL be able to enter it, and only while it is open. Circle jams SHALL NOT take part.

#### Scenario: Someone else's jam
- **WHEN** a member who didn't start the jam tries to enter it
- **THEN** it is refused

### Requirement: Winning
When the week is over, the finished entry with the most loves SHALL win. On a tie, the one finished first SHALL win. Each of its poets SHALL get 25 karma and a badge.

#### Scenario: Tie
- **WHEN** two entries have the same number of loves
- **THEN** the one that finished earlier wins

#### Scenario: No finished entries
- **WHEN** no entry was finished by the end of the week
- **THEN** there is no winner yet, and nobody gets the reward
