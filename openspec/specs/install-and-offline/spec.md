# install-and-offline Specification

## Purpose

Kavijam as an app on the home screen, and what happens without a connection.

## Requirements

### Requirement: Installing
Kavijam SHALL be installable to the home screen, and settings SHALL show how on this device. The feed SHALL offer it once where the browser allows, and not again after "Not now".

#### Scenario: Offer dismissed
- **WHEN** a person taps "Not now"
- **THEN** the offer doesn't come back on that device

### Requirement: Opening a page offline
Opening a page without a connection SHALL show a friendly offline page with a way to try again. Poems SHALL always come from the network, so none is shown out of date.

#### Scenario: No connection
- **WHEN** a person opens a poem while offline
- **THEN** they see the offline page
