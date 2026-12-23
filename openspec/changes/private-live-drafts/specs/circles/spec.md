# Spec Delta

## MODIFIED Requirements

### Requirement: Circle privacy
A circle, its jams, who sits in them, their lines, drafts and comments, and its chat SHALL be visible only to its members. Its jams SHALL NOT appear in quick match, public feeds, editors' picks or challenge results, and SHALL NOT be printable.

#### Scenario: Outsider looks for a circle jam
- **WHEN** a poet outside the circle opens or tries to join one of its jams
- **THEN** the jam and its lines are not shown, and joining is refused

#### Scenario: Poet who left or was removed
- **WHEN** a poet leaves the circle or the owner removes them
- **THEN** they can no longer see, write in, invite to or hear about the circle's jams, and their seat in open ones is free

#### Scenario: Outsider asks who is in a circle's jam
- **WHEN** a poet outside the circle asks for the poets in one of its jams, or for the jams a poet is in
- **THEN** the circle's jams are left out
