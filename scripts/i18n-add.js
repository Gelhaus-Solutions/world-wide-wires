#!/usr/bin/env node
// Adds, changes, renames or removes labels in src/i18n/en.js, keeping it sorted (scripts/lib/dict.js).
//
//   node scripts/i18n-add.js changes.json    {"pnis.ready": "Ready in {n} days", "pnis.old_label": null}
//                                            a string sets the text, {"one":…,"other":…} sets a plural,
//                                            null removes it
//   node scripts/i18n-add.js -               the same JSON from stdin
//   node scripts/i18n-add.js --rename old.label new.label    in the dictionary and everywhere in src/
const fs = require('node:fs');
const path = require('node:path');
const D = require('./lib/dict');

const LABEL = /^[a-z0-9_]+(\.[a-z0-9_]+)+$/;
const die = (m) => { console.error(m); process.exit(1); };
const args = process.argv.slice(2);
const { header, dict } = D.read('en');

if (args[0] === '--rename') {
  const [, from, to] = args;
  if (!LABEL.test(from || '') || !LABEL.test(to || '')) die('usage: i18n-add.js --rename old.label new.label');
  if (from in dict) {
    if (to in dict) die(`already has ${to}`);
    dict[to] = dict[from];
    delete dict[from];
    D.write('en', dict, header);
  }
  // The code: quoted labels in tr()/trn()/N_() calls and tables, and data-i18n attributes.
  const { listFiles } = require('./lib/page');
  const src = path.join(__dirname, '..', 'src');
  let n = 0;
  for (const f of listFiles(src)) {
    if (f === 'i18n/en.js') continue;
    const p = path.join(src, f), t = fs.readFileSync(p, 'utf8');
    const u = t.replace(new RegExp(String.raw`(['"\x60])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\1`, 'g'), (m, q) => { n++; return q + to + q; });
    if (u !== t) fs.writeFileSync(p, u);
  }
  console.log(`renamed ${from} → ${to} in the dictionary and ${n} place(s) in src/`);
  process.exit(0);
}

if (args.length !== 1) die('usage: i18n-add.js changes.json | - | --rename old.label new.label');
const changes = JSON.parse(fs.readFileSync(args[0] === '-' ? 0 : args[0], 'utf8'));
let set = 0, del = 0;
for (const [label, v] of Object.entries(changes)) {
  if (!LABEL.test(label)) die(`${JSON.stringify(label)} is not a label like 'area.some_words'`);
  if (v === null) {
    if (label in dict) { delete dict[label]; del++; }
    continue;
  }
  const ok = typeof v === 'string' ? !!v.trim() : v && typeof v.one === 'string' && typeof v.other === 'string' && v.one.trim() && v.other.trim();
  if (!ok) die(`${label}: give a non-empty string, or {"one": …, "other": …}`);
  dict[label] = v; set++;
}
D.write('en', dict, header);
console.log(`en: ${set} set, ${del} removed`);
