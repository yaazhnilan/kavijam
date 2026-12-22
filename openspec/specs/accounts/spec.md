# accounts Specification

## Purpose

How people sign up, sign in, become poets and leave.

## Requirements

### Requirement: Signing up with email
A person SHALL be able to sign up with an email address and a password of at least 8 characters typed twice. The account SHALL work only after the email address is confirmed, and the confirmation SHALL be resendable. There are no guest accounts.

#### Scenario: Sign-in before confirming
- **WHEN** someone signs in before confirming their email address
- **THEN** they are not signed in

#### Scenario: Passwords differ
- **WHEN** the two passwords don't match
- **THEN** no account is made and they are told why

### Requirement: Signing in
A person SHALL sign in with email and password. Google and Apple SHALL be offered as other ways in; where one isn't switched on, the person SHALL be told to use email instead. A wrong email and a wrong password SHALL give the same message.

#### Scenario: Wrong password
- **WHEN** someone enters a wrong password
- **THEN** they see "Wrong email or password" and stay signed out

### Requirement: Resetting a password
A person SHALL be able to set a new password through a link sent to their email. The answer SHALL be the same whether or not the address has an account.

#### Scenario: Unknown address
- **WHEN** someone asks for a reset for an address with no account
- **THEN** they see the same message as for a known one

### Requirement: Signed-out visitors
Without signing in, a visitor SHALL see only the landing, sign-up, sign-in help, offline, privacy and terms pages. Any other page SHALL send them to the landing page, and back to where they were going after sign-in. The app SHALL never send them to another website.

#### Scenario: Shared link while signed out
- **WHEN** a signed-out visitor opens a link to a poem and then signs in
- **THEN** they arrive at that poem

#### Scenario: Link that points elsewhere
- **WHEN** the return address in a sign-in link points to another website
- **THEN** the person lands on their feed instead

### Requirement: Becoming a poet
Before writing, a person SHALL choose a unique pen name of 3 to 20 lowercase letters, numbers or underscores, take the community pledge, confirm they are 13 or older and accept the terms. They MAY choose the languages they write in. The pledge SHALL NOT be undone.

#### Scenario: Pen name taken
- **WHEN** someone picks a pen name another poet has
- **THEN** it is refused

#### Scenario: Skipping the steps
- **WHEN** someone who hasn't finished these steps tries to start a jam, follow or message
- **THEN** it is refused

### Requirement: Downloading your data
A signed-in person SHALL be able to download, as one file, their profile, lines, jams, follows, blocks, loves, saves, sent messages and reports.

#### Scenario: Signed out
- **WHEN** a signed-out visitor asks for the file
- **THEN** they get nothing

### Requirement: Deleting an account
A person SHALL be able to delete their account by typing their pen name. Their profile SHALL disappear at once. Lines they wrote in shared poems SHALL stay, credited to "former poet".

#### Scenario: Poem written with others
- **WHEN** a poet who wrote in a finished poem deletes their account
- **THEN** the poem stays whole and their line shows "former poet"
