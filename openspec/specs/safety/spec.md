# safety Specification

## Purpose

Keeping the app kind: reports, moderation and limits. Blocking is in `follows-and-privacy`.

## Requirements

### Requirement: Reporting
An active poet SHALL be able to report a person, jam, line, message or comment with a reason of 1 to 500 characters. Only the reporter and admins SHALL see the report.

#### Scenario: Reported person looks
- **WHEN** the reported person tries to see reports about them
- **THEN** they see none

### Requirement: Moderation
Admins SHALL be able to see open and closed reports, replace a line or message with "[removed by moderator]", delete a comment, suspend and restore an account, and resolve or dismiss a report. Nobody else SHALL.

#### Scenario: Not an admin
- **WHEN** a poet who isn't an admin tries to remove a line
- **THEN** it is refused and the line stays

### Requirement: Suspension
A suspended person SHALL be able to read, and SHALL NOT write, follow, comment or message. They SHALL see a notice that says so.

#### Scenario: Suspended poet comments
- **WHEN** a suspended poet tries to comment
- **THEN** it is refused

### Requirement: Kind words
The app SHALL refuse lines, titles, prompts, comments, circle names and challenge texts with a word on its short blocked list, and ask for different words. Ordinary words that merely contain one SHALL be accepted. Private and circle messages are not checked.

#### Scenario: Blocked word
- **WHEN** a poet adds a line with a blocked word
- **THEN** it isn't added and they are asked for different words

### Requirement: Limits against floods
The app SHALL refuse more than 20 private messages a minute or 1,000 a day, 20 circle messages a minute, 60 follows an hour, 8 comments a minute or 200 a day, 20 new jams a day, 30 lines in 10 minutes, 20 reports a day and 5 new circles a day, and SHALL say when to try again.

#### Scenario: Ninth comment in a minute
- **WHEN** a poet posts a ninth comment within a minute
- **THEN** it is refused with a message to wait
