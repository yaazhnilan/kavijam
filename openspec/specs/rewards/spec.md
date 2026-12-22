# rewards Specification

## Purpose

Karma, streaks and badges for writing and for kind acts.

## Requirements

### Requirement: Karma
Poets SHALL earn karma as follows: writing a line 1, finishing a poem 5 for each of its poets, loving someone else's poem 1, someone loving your poem 1, a first comment on someone else's poem 2, an editors' pick 10, and a weekly challenge win 25. Each act SHALL count once. Karma SHALL be added within about a minute, and bots SHALL earn none.

#### Scenario: Love taken back and given again
- **WHEN** a reader loves, unloves and loves the same poem again
- **THEN** karma was given once

#### Scenario: Loving your own poem
- **WHEN** a poet loves a poem they wrote in
- **THEN** no karma is given for it

### Requirement: Writing streak
A poet's streak SHALL grow by one for each day, in their own time zone, on which they write at least one line. It SHALL still show the day after the last line, and end if a whole day passes without one.

#### Scenario: Two lines in one day
- **WHEN** a poet writes two lines on the same day
- **THEN** the streak grows by one

### Requirement: Badges
Poets SHALL earn each badge once and be told: first line; first, 10 and 50 finished poems; 7 and 30 days in a row; 100 and 1,000 karma; finished poems in 3 languages; a finished challenge poem; a challenge win; an editors' pick. Badges SHALL be visible to others and kept once earned.

#### Scenario: Streak ends
- **WHEN** a poet with the 7-day badge misses a day
- **THEN** they keep the badge
