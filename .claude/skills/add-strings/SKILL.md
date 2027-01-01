---
name: add-strings
description: Add or change player-facing text in World Wide Wires: labels in the code, English in src/i18n/en.js.
---

# Adding or changing player-facing text

Text is keyed by **label** ([docs/adr/0003-translations-by-label.md](../../../docs/adr/0003-translations-by-label.md)).
The code says `tr('pnis.delivery_2_to_6_weeks')`; the English is in `src/i18n/en.js`. The game is in
English only, and every string still goes through a label.

## In the code

- `tr('area.label', {name})`: the text, with `{placeholders}` filled.
- `trn('area.label', n, vars)`: plurals. One label, whose entry is `{"one": "…", "other": "…"}`;
  `{n}` is filled in for you.
- `N_('area.label')`: a label kept in a table or a save and translated where it is shown with `tr(x)`.
  Anything stored in `S` must be an `N_()` label (or an index), never the text and never a label written
  any other way: the build shortens every label it sees in `tr()`/`trn()` to an id that changes between
  releases, and keeps the `N_()` ones whole.
- The label is always a string literal, the first argument of `tr`/`trn`/`N_`. A label anywhere else
  (`const x='pnis.ready'`) is an error in `npm run i18n:check`.
- Static HTML in `src/index.html`: `data-i18n="area.label"` on the element, with its English inside it;
  `data-i18n-aria-label="…"` and `data-i18n-title="…"` next to those attributes.
- Don't build sentences from fragments; write whole sentences.

## Naming a label

`area.some_words`: the area is the file or topic it is shown in (`pnis`, `own_cable`, `dashboard`,
`page` for the static markup), or `common` for text used all over and short everyday words. The words
are the first few words of the English, lower case, `_` between them: `pnis.ready_in_about_n_days`.
Reuse an existing label when the text and the meaning are the same (`grep -n '"Close"' src/i18n/en.js`).

## In the dictionary

One entry per line, **sorted by label**. Don't edit it by hand:

```bash
cat > /tmp/strings.json <<'JSON'
{ "pnis.ready_in_about_n_days": "Ready in about {n} days",
  "save.n_pop": { "one": "{n} POP", "other": "{n} POPs" } }
JSON
node scripts/i18n-add.js /tmp/strings.json          # a string or {one, other} sets an entry, null removes it
node scripts/i18n-add.js --rename old.label new.label   # in the dictionary and everywhere in src/
node scripts/i18n-check.js                          # 0 problems
```
