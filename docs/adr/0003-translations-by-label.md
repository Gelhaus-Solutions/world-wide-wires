# ADR 0003: Text is keyed by labels, not by English text

- Status: accepted
- Date: 2026-10-27, narrowed 2026-12-31 (English only)

## Decision

- Code uses **labels**: `tr('pnis.delivery_2_to_6_weeks')`, `trn('save.n_pop', n)`, `N_('common.optics')`.
  A label is `area.words`: the area is where the text is used (`pnis`, `own_cable`, `page`, or `common`
  for text used in several places and short shared words), the words are a few of its first words.
- **The English is a dictionary**, `src/i18n/en.js`, inlined into the game script by the build. It is the
  only one: the game has no language choice. Labels stay, so that all text is in one place.
- **Plurals are one label** with `{"one": …, "other": …}`: `trn('save.n_pop', n, vars)`.
- **Static markup** says `data-i18n="label"` (and `data-i18n-aria-label`, `data-i18n-title`) and keeps its
  English text, so the page still reads without JavaScript.

## Consequences

- **Changing wording is one line** in `en.js`.
- **`npm run i18n:check`** verifies that every label used in `src/` is defined, every label is used, and
  the dictionary is sorted.
- **Saves:** anything in a save that holds text to show later holds its label (`N_()`).
- **The shipped page uses short ids, not labels.** Shipped as written, every label would be in the page
  twice. So the build (`scripts/lib/compile-labels.js`) gives every label a short id in the code, the
  markup and the dictionary. Labels passed to `N_()` keep their name, because the game stores those in
  saves and an id would mean something else in the next release. The checker rejects a label that is not
  the first argument of `tr()`/`trn()`/`N_()`, since the build cannot see it.
