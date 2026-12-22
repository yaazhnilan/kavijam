# follows-and-privacy Specification

## Purpose

Who can follow whom, what a private account hides, and what blocking does.

## Requirements

### Requirement: Following
An active poet SHALL be able to follow a public account at once. Following a private account SHALL send a request that only that account can accept.

#### Scenario: Private account
- **WHEN** a poet follows a private account
- **THEN** the follow is pending and the account gets a follow request

#### Scenario: Accepting your own request
- **WHEN** the poet who asked tries to accept the request themselves
- **THEN** it stays pending

### Requirement: Private profiles
A private account's profile page SHALL show its poems, jams, followers and following only to its owner, its accepted followers and admins. Finished poems it took part in outside circles SHALL stay public in the feed and at their own address, because they belong to every poet who wrote them.

#### Scenario: Stranger opens the profile
- **WHEN** a poet who doesn't follow a private account opens its profile
- **THEN** they see that the account is private, and none of its poems or lists

#### Scenario: Request accepted
- **WHEN** a private account accepts a follow request
- **THEN** the follower can view the profile and is notified

### Requirement: Making an account public
When a private account becomes public, its pending follow requests SHALL be accepted.

#### Scenario: Pending request
- **WHEN** an account with a pending request becomes public
- **THEN** the requester becomes a follower

### Requirement: Blocking
Blocking someone SHALL remove follows in both directions and stop either person from following or messaging the other. A poet's block list SHALL be visible only to them.

#### Scenario: Blocked poet tries to follow
- **WHEN** a blocked poet tries to follow the person who blocked them
- **THEN** the follow is refused

#### Scenario: Looking for blocks
- **WHEN** a blocked poet reads the list of blocks
- **THEN** they don't see that they were blocked
