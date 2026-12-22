# jam-photos Specification

## Purpose

One picture behind a poem, chosen by the poet who started it.

## Requirements

### Requirement: Choosing a photo
The poet who started a jam SHALL be able to add, change or remove one photo while the jam is open. It SHALL be a photo they uploaded, made smaller before upload to at most 3 MB, and shown behind the poem and in its share picture.

#### Scenario: Another member
- **WHEN** a member who didn't start the jam tries to set its photo
- **THEN** it is refused

#### Scenario: After the end
- **WHEN** the starter tries to change the photo of a finished poem
- **THEN** it is refused
