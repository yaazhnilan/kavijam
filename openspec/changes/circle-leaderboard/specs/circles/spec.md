# Spec Delta

## ADDED Requirements

### Requirement: Monthly leaderboard
A circle SHALL show its members how much each of them wrote in the circle this month: 1 point for a line and 5 for each finished poem they wrote in. It SHALL start again on the 1st of each month, UTC, and show the top three of the month before. Members with the same points SHALL share a place.

#### Scenario: Finished poem
- **WHEN** a member writes one line in a circle poem that is finished this month
- **THEN** they have 6 points for it

#### Scenario: Writing elsewhere
- **WHEN** a member writes in a jam outside the circle
- **THEN** their points in the circle don't change

#### Scenario: Outsider
- **WHEN** someone who isn't a member asks for the circle's leaderboard
- **THEN** it is refused

#### Scenario: Member leaves
- **WHEN** a member leaves the circle
- **THEN** they are no longer listed

### Requirement: Turning the leaderboard off
The circle's owner SHALL be able to turn the leaderboard off and on. While it is off, nobody SHALL see it.

#### Scenario: Member tries
- **WHEN** a member who isn't the owner tries to turn it off
- **THEN** nothing changes
