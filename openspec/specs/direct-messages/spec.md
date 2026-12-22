# direct-messages Specification

## Purpose

One-to-one chats, and each poet's control over who can reach them.

## Requirements

### Requirement: Who can message whom
Each poet SHALL choose who can start a chat with them: everyone, people they follow, or no one. Nobody SHALL be able to message themselves, a bot, or someone when either has blocked the other.

#### Scenario: Only people they follow
- **WHEN** a poet writes to someone who accepts messages only from people they follow, and isn't followed by them
- **THEN** the chat is refused

#### Scenario: Bot poet
- **WHEN** a poet tries to message a bot
- **THEN** the chat is refused

### Requirement: Message requests
A new chat from someone the recipient doesn't follow SHALL arrive as a request. The recipient SHALL NOT be able to reply until they accept it, and SHALL be able to decline it, which deletes the chat.

#### Scenario: Stranger writes
- **WHEN** a poet the recipient doesn't follow starts a chat
- **THEN** it appears under requests

#### Scenario: Declined
- **WHEN** the recipient declines a request
- **THEN** the chat is deleted

### Requirement: Private conversations
Messages SHALL be readable only by the two people in the chat, and by admins for moderation.

#### Scenario: Outsider
- **WHEN** a poet who isn't in the chat asks for its messages
- **THEN** they get none
