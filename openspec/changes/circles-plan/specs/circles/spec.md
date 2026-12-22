# Spec Delta

## MODIFIED Requirements

### Requirement: Joining a circle
An active poet SHALL join a circle with its invite code. A circle SHALL hold at most 50 poets, or as many as it has paid seats. A poet who blocked the owner, or was blocked by them, SHALL NOT be able to join.

#### Scenario: Valid code
- **WHEN** a poet enters a circle's code in upper or lower case
- **THEN** they become a member

#### Scenario: Full circle
- **WHEN** a poet tries to join a circle with 50 poets
- **THEN** they are told it is full

#### Scenario: Paid seats
- **WHEN** a poet joins a circle that has 120 paid seats and 80 poets
- **THEN** they become a member
