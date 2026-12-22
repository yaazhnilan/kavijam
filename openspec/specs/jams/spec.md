# jams Specification

## Purpose

How poets start, join, write and finish a poem together, one line at a time.

## Requirements

### Requirement: Starting a jam
An active poet SHALL be able to start a jam by choosing a form, a language, and optionally a title, a prompt and a first line. The poet who starts it SHALL become its first member. Only poets who have finished onboarding and are not suspended are active.

#### Scenario: Jam started with a first line
- **WHEN** an active poet starts a jam and writes a first line
- **THEN** the jam is open, the poet is a member, and their line is line 1

#### Scenario: Suspended poet
- **WHEN** a suspended poet tries to start a jam
- **THEN** the jam is refused

### Requirement: Line count by form
The number of lines SHALL follow the form: quick 3, haiku 3, tanka 5, kural 2, doha 2, sher 2 and shloka 4, whatever the poet asks for. A ghazal SHALL have an even number of lines from 6 to 12, and free verse from 2 to 12.

#### Scenario: Fixed form
- **WHEN** a poet starts a haiku and asks for 9 lines
- **THEN** the jam has 3 lines

#### Scenario: Ghazal with an odd count
- **WHEN** a poet starts a ghazal and asks for 7 lines
- **THEN** the jam has 6 lines, so it ends on a whole couplet

### Requirement: Line length
A line SHALL be 1 to 200 characters long. A quick jam line SHALL have at most 17 words, where text without spaces counts as one word. Syllable, seer and matra counts SHALL be shown as guidance and never block a line.

#### Scenario: Quick jam line too long
- **WHEN** a poet adds an 18-word line to a quick jam
- **THEN** the line is refused with a message about the 17-word limit

#### Scenario: Haiku line off the pattern
- **WHEN** a poet adds a 6-syllable line where the haiku pattern asks for 5
- **THEN** the line is accepted

### Requirement: Taking turns
Only members of an open jam SHALL add lines, and no poet SHALL write two lines in a row.

#### Scenario: Two in a row
- **WHEN** the poet who wrote the last line tries to add the next one
- **THEN** the line is refused and they are told to wait for someone else

#### Scenario: Not a member
- **WHEN** a poet who hasn't joined tries to add a line
- **THEN** the line is refused and they are told to join first

### Requirement: Joining a jam
An active poet SHALL be able to join an open jam from the list or with its invite code, in upper or lower case. A jam SHALL never have more members than lines. A poet blocked by the jam's starter, or who blocked them, SHALL NOT be able to join.

#### Scenario: Join by code
- **WHEN** a poet enters a jam's code in lower case
- **THEN** they become a member of that jam

#### Scenario: Full jam
- **WHEN** a poet tries to join a jam that has as many members as lines
- **THEN** they are told the jam is full

### Requirement: Quick match
Quick match SHALL seat an active poet in an open jam from the last 30 days that has a free seat and that they are not already in, looking first at their own languages and mixed-language jams, then at any language. It SHALL never overfill a jam or offer a circle's jam. When nothing fits, the app SHALL offer to start a new jam.

#### Scenario: Many poets at once
- **WHEN** twelve poets tap quick match at the same moment
- **THEN** each is seated in an open jam and no jam has more members than lines

#### Scenario: Nothing free
- **WHEN** no open jam has a seat for the poet
- **THEN** they are taken to the new jam page

### Requirement: Leaving a jam
A member SHALL be able to leave an open jam only if they haven't written in it.

#### Scenario: Leaving after writing
- **WHEN** a poet who has written a line tries to leave
- **THEN** they stay a member and are told they can't leave after writing

### Requirement: Finishing a poem
A jam SHALL finish when its last line is written. A finished poem SHALL accept no more lines or members, and every member SHALL be notified.

#### Scenario: Last line
- **WHEN** a poet adds the last line
- **THEN** the poem is finished, and every member is told

#### Scenario: Line after the end
- **WHEN** a poet tries to add a line to a finished poem
- **THEN** the line is refused
