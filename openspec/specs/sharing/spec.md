# sharing Specification

## Purpose

How a poem leaves the app, as a link, a picture or a chat message.

## Requirements

### Requirement: Sharing a poem
A reader SHALL be able to share any poem they can see. A finished poem SHALL be shared as a picture where the device allows it, and otherwise as text with a link, or by copying the link.

#### Scenario: Device without sharing
- **WHEN** the device has no share sheet
- **THEN** the link is copied and the reader is told

### Requirement: Poem as a picture
Every finished poem outside circles SHALL be available as a picture with its title, prompt, lines, poets' names and photo. Unfinished and circle poems SHALL NOT have one.

#### Scenario: Circle poem
- **WHEN** anyone, member or not, asks for a circle poem's picture
- **THEN** nothing is found

### Requirement: Sending a poem in a chat
A poet SHALL be able to send a finished poem to someone they already have an accepted chat with.

#### Scenario: Sent to a friend
- **WHEN** a poet shares a poem in a chat
- **THEN** the other person sees the poem in the conversation
