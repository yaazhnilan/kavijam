---
name: poem-forms
description: How poem forms, line limits, languages and syllable counting fit together in Kavijam. Use when adding or changing a form (haiku, kural, ghazal and so on), a language, a word limit, or the word, syllable, seer or matra counter.
---

# Forms and languages

The same facts live in the app and in the database. Change both, or people see one rule and get another.

## A form

| Where | What |
|---|---|
| `FormId` in `src/lib/types.ts` | the id |
| `FORMS` in `src/lib/forms.ts` | name, description, lines, pattern, unit, `more` |
| `jams_form_check` (new migration) | the allowed ids |
| `form_line_count()` (new migration) | the fixed or clamped line count |
| `scripts/bots.ts` | only if bots should write it |
| `tests/unit/forms.test.ts`, `tests/db/rules.test.ts` | targets per line, and the enforced line count |

- Line counts are enforced in the database. Syllable, seer and matra targets are guidance only: the counters are estimates, so never refuse a line because of them.
- The quick jam's 17-word limit **is** enforced, by `check_line_words()`. Keep it equal to `QUICK_WORD_LIMIT`.
- Two-line couplet forms set `couplets: true`. Ghazals keep to whole couplets, 6 to 12 lines.
- New forms go under More forms (`more: true`) unless asked otherwise.

## A language

- New jams can use `LANGUAGES` in `src/lib/forms.ts`. Older poems may carry one from `EARLIER_LANGUAGES`; never remove an id from either, or from `known_languages()` in the database.
- To offer an earlier language again (Tamil, for example), move its entry up to `LANGUAGES`. The database already accepts it. The unit test that counts launch languages needs updating.
- A brand new language also needs `known_languages()` in a new migration and a Noto font for its script in both font lists in `src/app/globals.css`.
- Poem text always renders with `dir="auto"`, so Arabic and Urdu read right to left.

## Counting

`countUnits()` picks the method by script: vowel groups for Latin, aksharas for Indian scripts, matras for Devanagari in a doha, and one per word for scripts whose vowels aren't written. Text without spaces (Chinese, Japanese) counts as one word. When you change a counter, add real lines of poetry with known counts to the unit tests.
