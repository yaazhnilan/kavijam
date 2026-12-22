# paid-extras Specification

## Purpose

Kavijam Plus, prints and the yearly book. Writing and reading poems are always free.

## Requirements

### Requirement: Payments can be off
When no Stripe key is set, the app SHALL work normally and refuse purchases with a friendly message.

#### Scenario: No key
- **WHEN** a poet tries to buy Plus while payments are off
- **THEN** they are told payments aren't switched on yet, and nothing is charged

### Requirement: Payment state comes from Stripe
Plus and paid orders SHALL change only through Stripe events with a valid signature. Poets SHALL NOT be able to give themselves Plus or change an order. Receiving the same event twice SHALL have no further effect.

#### Scenario: Forged event
- **WHEN** an event arrives with a bad signature
- **THEN** it is rejected and nothing changes

#### Scenario: Event sent twice
- **WHEN** Stripe sends the same paid event twice
- **THEN** the order is paid once and the buyer gets one notification

### Requirement: Plus
Plus SHALL last while the subscription is active, with three days of grace after the period ends. It SHALL unlock themes, poem fonts, mood history, unlimited circles and the yearly book.

#### Scenario: Theme without Plus
- **WHEN** a poet without Plus picks a Plus theme
- **THEN** their theme stays as it was

#### Scenario: Old subscription ends
- **WHEN** Stripe reports the end of a subscription that has since been replaced
- **THEN** the poet keeps Plus

### Requirement: Prints need every poet's consent
A poem SHALL be printable only when it is finished, isn't in a circle, and every poet who wrote in it allows prints.

#### Scenario: One poet says no
- **WHEN** one of the poem's poets turns prints off
- **THEN** nobody can order a print of it

### Requirement: Yearly book
A poet SHALL be able to open their book for a year with Plus or with a paid book order for that year.

#### Scenario: Different year
- **WHEN** a poet without Plus who bought one year's book opens another year
- **THEN** it stays closed
