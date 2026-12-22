# notifications Specification

## Purpose

What the app tells people, in the app and on their devices.

## Requirements

### Requirement: What people are told about
A person SHALL be notified of new followers, follow requests and acceptances, messages, jam invites, new lines and finished poems in their jams, comments, mentions, editors' picks, badges, new jams in their circles, and orders paid or shipped. Nobody else SHALL see their notifications.

#### Scenario: Someone else writes the next line
- **WHEN** a poet adds a line that isn't the last one
- **THEN** every other member of the jam is told and asked if it's their turn

#### Scenario: Reading another person's notifications
- **WHEN** a poet tries to read someone else's notifications
- **THEN** they see nothing

### Requirement: Unread count
The bell SHALL show how many notifications are unread, live. Messages SHALL be counted on the messages tab instead. A person SHALL NOT be able to change the count except by reading or clearing notifications.

#### Scenario: New comment
- **WHEN** a comment arrives while the app is open
- **THEN** the bell count goes up without a reload

### Requirement: One notice per chat
A chat SHALL have at most one unread message notification at a time, and a muted chat SHALL have none.

#### Scenario: Five messages in a row
- **WHEN** someone sends five messages before the other person looks
- **THEN** the other person has one notification for that chat

### Requirement: Inviting to a jam
A member of a jam SHALL be able to invite someone who follows them or whom they follow, unless either blocked the other. In a circle jam, both SHALL be members of the circle. An invite SHALL NOT take a seat.

#### Scenario: Stranger
- **WHEN** a poet tries to invite someone with no follow in either direction
- **THEN** it is refused

### Requirement: Push notifications
A person SHALL turn push on or off for each device, and it SHALL be off until they do. Each notification SHALL be pushed once, within seconds, and open the right page when tapped. Where push isn't set up, or the browser can't show it, the app SHALL say so.

#### Scenario: Two devices, one switched on
- **WHEN** a person turned push on only on their phone
- **THEN** their laptop shows no push notifications
