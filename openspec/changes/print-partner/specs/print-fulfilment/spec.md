# Spec Delta

## Purpose

Sends paid prints to a print company, keeps the buyer informed, and never leaves a paid order unnoticed.

## ADDED Requirements

### Requirement: Sending paid prints
A paid card, poster or framed print SHALL be sent to the print company once, an hour after payment. Unpaid, cancelled and refunded orders SHALL NOT be sent.

#### Scenario: Job runs twice
- **WHEN** sending is tried twice for the same order
- **THEN** one print is ordered

#### Scenario: Refunded within the hour
- **WHEN** an admin marks the order refunded before it is sent
- **THEN** it is not sent

#### Scenario: Consent withdrawn after payment
- **WHEN** a poet turns prints off after a buyer has paid
- **THEN** the paid order is still printed, and no new one can be made

### Requirement: Following an order
The order SHALL show being printed and shipped, with tracking, as the print company reports them, and the buyer SHALL be notified when it ships. Nothing sent by anyone else SHALL change an order.

#### Scenario: Made-up update
- **WHEN** someone who isn't the print company sends an update for an order
- **THEN** the order doesn't change

### Requirement: When something goes wrong
An order that can't be sent, or that the print company rejects, SHALL stay on the admin page with the reason. An admin SHALL be able to send it again or finish it by hand. Nobody else SHALL see the reason or the address, except the buyer their own address.

#### Scenario: Address refused
- **WHEN** the print company refuses the address
- **THEN** admins see the order with that reason, and it isn't marked as being printed

#### Scenario: Poet looks at the list
- **WHEN** a poet who isn't an admin opens the orders page
- **THEN** they get nothing

### Requirement: Works without a partner
Without a partner key, orders SHALL wait on the admin page to be handled by hand, as before.

#### Scenario: No key
- **WHEN** a print is paid for and no partner key is set
- **THEN** it appears on the admin page as to do
