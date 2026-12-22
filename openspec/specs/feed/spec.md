# feed Specification

## Purpose

How readers find finished poems, love them and keep them.

## Requirements

### Requirement: For you and Following
The feed SHALL have two tabs, newest finished poem first. For you SHALL show finished poems from everyone, without circle poems. Following SHALL show finished poems by people the reader follows, including circle poems only from circles the reader is in.

#### Scenario: Circle poem by someone I follow
- **WHEN** a followed poet finishes a poem in a circle the reader isn't in
- **THEN** the poem is in neither tab for that reader

### Requirement: New poems arrive by themselves
An open feed SHALL pick up new poems within about 20 seconds without a reload. At the top of the page they SHALL slide in; further down, a button SHALL say how many are waiting, so reading isn't interrupted.

#### Scenario: Reading further down
- **WHEN** a poem finishes while the reader has scrolled down
- **THEN** the page doesn't move and a "1 new poem" button appears

### Requirement: Reading more
The feed SHALL load older poems as the reader scrolls, refresh by pulling down or with a button, and say when it can't reach the network while keeping the poems already shown.

#### Scenario: Connection lost
- **WHEN** the phone goes offline with the feed open
- **THEN** the poems stay on screen with a note that the reader is offline

### Requirement: Swipe view
The reader SHALL be able to switch to one poem per screen, and move with a swipe, scroll or the arrow keys.

#### Scenario: Arrow key
- **WHEN** the reader presses the down arrow in swipe view
- **THEN** the next poem is shown

### Requirement: Loving and saving
An active poet SHALL be able to love a poem with the heart or a double tap, and take it back. Each poem SHALL count each person once. Saving a poem SHALL be private to the person who saved it.

#### Scenario: Double tap twice
- **WHEN** a reader double-taps a poem they already love
- **THEN** the love stays and the count doesn't change

#### Scenario: Someone else's saves
- **WHEN** a poet tries to see what another poet saved
- **THEN** they see nothing

### Requirement: Editors' picks
Admins SHALL be able to mark a finished poem outside circles as an editors' pick, and undo it. Picks SHALL appear at the top of For you, and the poem's poets SHALL be notified.

#### Scenario: Not an admin
- **WHEN** a poet who isn't an admin tries to pick a poem
- **THEN** it is refused
