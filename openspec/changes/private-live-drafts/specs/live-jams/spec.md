# Spec Delta

## MODIFIED Requirements

### Requirement: Seeing someone write
People viewing an open jam SHALL see the draft of the poet who is writing, and who else is there. Only signed-in people who can see the jam SHALL receive either. Only active people SHALL be shown as there, and only an active poet in the open jam SHALL be able to send a draft. Drafts SHALL NOT be stored, and SHALL disappear when the poet adds the line, leaves or goes quiet for about 8 seconds.

#### Scenario: Poet stops
- **WHEN** a poet types half a line and closes the page
- **THEN** the draft disappears for the others and is kept nowhere

#### Scenario: Outsider listens to a circle's jam
- **WHEN** someone outside the circle, or not signed in, connects to the live drafts of its jam with the jam's id
- **THEN** the connection is refused and they receive nothing

#### Scenario: Visitor sends a draft
- **WHEN** someone who is only viewing a jam sends a draft to it
- **THEN** nobody receives it

#### Scenario: Visitor joins
- **WHEN** a visitor joins the jam they are viewing and starts writing
- **THEN** the others see their draft without a reload
