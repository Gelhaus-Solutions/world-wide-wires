#!/usr/bin/env node
// Writes tests/fixtures/huge-network.json, the big network `npm run perf -- --huge` measures on and that can be
// imported in the game by hand (scripts/lib/big-network.js says what is in it). Deterministic:
//   node scripts/big-network.js
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('../tests/harness');
const net = require('./lib/big-network');

const { ev, errors } = load({ seed: 4242 });
net.build(ev);
if (errors.length) { console.error(errors); process.exit(1); }
const out = path.join(__dirname, '..', 'tests', 'fixtures', 'huge-network.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
// The game's own export format, so it can be imported by hand. A fixed date: the file is always the same.
const save = ev(`JSON.stringify({app:SAVE_APP,format:SAVE_FORMAT,version:${JSON.stringify(require('../package.json').version)},exported:'2027-01-01T00:00:00.000Z',S:packSave(S)})`);
fs.writeFileSync(out, save + '\n');
console.log(`wrote ${path.relative(process.cwd(), out)} (${Math.round(save.length / 1024)} KB):`, net.facts(ev));
