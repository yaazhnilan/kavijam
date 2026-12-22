# Spec Delta

## ADDED Requirements

### Requirement: A photo with a line
A poet SHALL be able to add one photo they uploaded, of at most 3 MB, together with their own line. It SHALL be shown with that line wherever the poem's page or card is shown. The words SHALL still be required and stay readable over it.

#### Scenario: Three-photo story
- **WHEN** three poets each add a photo with their line in a quick jam
- **THEN** the finished poem shows three photos in order, each with its line

#### Scenario: Someone else's upload
- **WHEN** a poet tries to use a photo uploaded by another person
- **THEN** the line is refused

#### Scenario: Not their turn
- **WHEN** a poet who can't add the next line sends one with a photo
- **THEN** neither the line nor the photo is added

### Requirement: Removing a line's photo
A line's photo SHALL be removable by the poet who added it and by admins, at any time, and by nobody else. The words SHALL stay. Removing a line as an admin, or deleting the account, SHALL also remove the photo.

#### Scenario: Another member
- **WHEN** another poet of the jam tries to remove the photo
- **THEN** it stays

#### Scenario: Account deleted
- **WHEN** a poet deletes their account
- **THEN** their line stays as "former poet", without the photo

### Requirement: Line photos follow the poem
A line's photo SHALL be shown only to people who can see the poem. In a circle's jam that is the circle's members.

#### Scenario: Outsider
- **WHEN** someone outside the circle looks for its jam
- **THEN** they get neither the lines nor where their photos are kept
