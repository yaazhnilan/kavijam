# Spec Delta

## Purpose

What every screen guarantees to people who have low vision, use a keyboard or screen reader, or are sensitive to motion.

## ADDED Requirements

### Requirement: Readable text
Text SHALL have a contrast of at least 4.5 to 1 with what is behind it, or 3 to 1 for large text, in light and dark, in every theme and over photos.

#### Scenario: Small print in the light look
- **WHEN** a reader looks at the time and form beside a poem's title in the light look
- **THEN** that text meets 4.5 to 1

### Requirement: Larger text
With text set to twice its normal size, every screen SHALL stay usable on a phone, without cut-off words or sideways scrolling.

#### Scenario: Twice the size
- **WHEN** a reader opens a poem with text at 200 percent
- **THEN** every line, name and button can be read and reached

### Requirement: Keyboard use
Everything that can be tapped SHALL be reachable and usable with a keyboard, in reading order, with a visible outline. The first stop on each page SHALL be a link that skips to the content.

#### Scenario: Writing without a mouse
- **WHEN** a poet uses only the keyboard to open a jam, write a line and add it
- **THEN** they can do it, and always see where they are

### Requirement: Screen readers
Each control SHALL have a name that says what it does. A poem's title and lines SHALL be announced in the poem's language, and mixed-language poems without a language claim. New lines, new messages and errors SHALL be announced without moving the reader's place.

#### Scenario: Hindi poem
- **WHEN** a screen reader reads a Hindi poem while the app is in English
- **THEN** it switches to its Hindi voice for the poem

#### Scenario: Draft being typed
- **WHEN** another poet is typing
- **THEN** the reader hears once that they are writing, not every letter

### Requirement: Device wishes
The app SHALL follow the device's settings for less motion and for more contrast.

#### Scenario: Less motion
- **WHEN** the device asks for less motion
- **THEN** poems and hearts appear without moving
