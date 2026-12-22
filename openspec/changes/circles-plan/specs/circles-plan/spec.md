# Spec Delta

## Purpose

Lets a school, club or company pay for a larger circle and gives its helpers the tools to look after it.

## ADDED Requirements

### Requirement: Buying seats
A circle's owner SHALL be able to buy 10 to 500 seats for it at $2 each a month, change the number, and cancel. Only the owner SHALL see or change the plan, and only events with a valid Stripe signature SHALL turn it on or off. Without a Stripe key the app SHALL say the plan isn't available yet.

#### Scenario: Member tries to buy
- **WHEN** a member who isn't the owner tries to buy or change seats
- **THEN** it is refused

#### Scenario: Fewer seats than members
- **WHEN** the owner asks for fewer seats than the circle has members
- **THEN** it is refused with the number of members

#### Scenario: Plus is separate
- **WHEN** an owner buys or ends a circle plan
- **THEN** their own Kavijam Plus doesn't change

### Requirement: When payment stops
After a plan ends, with three days of grace, the circle SHALL keep its members, jams and chat. Helpers SHALL lose their tools, and nobody new SHALL join while it has 50 poets or more.

#### Scenario: Circle of 120
- **WHEN** the plan of a circle with 120 poets ends
- **THEN** all 120 can still read and write there, and a new poet can't join

### Requirement: Helpers
The owner of a paid circle SHALL be able to name members as helpers and undo it. Owner and helpers SHALL be able to remove members, chat messages, lines and comments in that circle. A helper SHALL NOT be able to remove the owner, name helpers or act outside the circle.

#### Scenario: Helper in another circle
- **WHEN** a helper tries to remove a line in a circle where they aren't one
- **THEN** it is refused

#### Scenario: Removed line
- **WHEN** a helper removes a line
- **THEN** it reads "[removed by moderator]" and the poem's turns and count don't change

### Requirement: Reports inside a paid circle
A member SHALL be able to report a message, line, comment or member to the circle's owner and helpers, or to Kavijam. A report about the owner or a helper SHALL go to Kavijam only. The reported person SHALL NOT see who reported them.

#### Scenario: Report about a helper
- **WHEN** a member reports a helper
- **THEN** Kavijam's admins see it, and the circle's owner and helpers don't
