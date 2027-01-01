// The guard on saves: from format 1 on, a save of ours loads for good and loses nothing of the network in it.
// tests/fixtures/save-v1.json was written by the game in format 1 and is never regenerated: when the game changes,
// this file has to keep loading.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load, browser } = require('./harness');

const TEXT = fs.readFileSync(path.join(__dirname, 'fixtures', 'save-v1.json'), 'utf8');
const FILE = JSON.parse(TEXT);

// What the player built and owns, read from a save.
const network = (s) => ({
  name: s.name, asn: s.asn, home: s.home, day: s.day, cash: s.cash,
  pops: Object.keys(s.pops).sort().map((c) => [c, s.pops[c].routers, s.pops[c].rgen, !!s.pops[c].bb]),
  links: s.links.map((l) => [l.id, l.a, l.b, l.kind, l.tier]),
  transit: s.transit.map((t) => [t.id, t.city, t.net, t.tier]),
  ix: Object.entries(s.ixp).sort(),
  pni: s.pni.map((p) => [p.id, p.city, p.net, p.tier, p.n]),
  caches: s.caches.map((c) => [c.id, c.city, c.net]),
  customers: s.biz.map((b) => [b.id, b.type, b.city, b.bw, b.rate]),
  cables: Object.keys(s.cabsys || {}).sort(),
  loans: s.loans,
});
const imported = (h, text) => {
  h.ev('window').__txt = text;
  return JSON.parse(h.ev('(()=>{const r=parseSave(window.__txt);if(r.err)return JSON.stringify({err:r.err});UI.pitched=true;UI.importing=r.s;ACT.importGo();return JSON.stringify({S:packSave(S)});})()'));
};

test('a format 1 save imports and loses nothing', () => {
  assert.equal(FILE.app, 'world-wide-wires');
  assert.equal(FILE.format, 1);
  const h = load(), r = imported(h, TEXT);
  assert.equal(r.err, undefined);
  assert.deepEqual(network(r.S), network(FILE.S));
  h.ev('dayTick();closeModal()');
  assert.deepEqual(h.errors, []);
});

test('a network in browser storage comes back after a reload', () => {
  const h = load({ storage: { 'ww-save-v1:keep': JSON.stringify(FILE.S) } });
  assert.deepEqual(network(JSON.parse(h.ev('JSON.stringify(packSave(S))'))), network(FILE.S));
  assert.deepEqual(h.errors, []);
});

test('what the game exports imports again, the same', () => {
  const a = load();
  imported(a, TEXT);
  a.ev('saveDl=(t)=>{window.__out=t};exportSave()');
  const out = a.ev('window.__out');
  const b = load(), r = imported(b, out);
  assert.deepEqual(network(r.S), network(JSON.parse(out).S));
  assert.deepEqual(network(r.S), network(FILE.S));
});

test('a file of Series of Tubes gets one sentence and changes nothing', () => {
  const h = load();
  h.ev('window').__txt = JSON.stringify({ app: 'series-of-tubes', version: '5.22.0', S: FILE.S });
  assert.equal(h.ev('parseSave(window.__txt).err'), h.ev("tr('save.from_series_of_tubes')"));
  // A bare save, without the envelope, is not ours either.
  h.ev('window').__txt = JSON.stringify(FILE.S);
  assert.ok(h.ev('parseSave(window.__txt).err'));
});

test('the storage of Series of Tubes is never read, written or deleted', () => {
  const b = browser(), theirs = { 'sot-save-v1': JSON.stringify(FILE.S), 'sot-slots': '{"v":1,"slots":[]}', 'sot-tut': '1', 'sot-mute': '1' };
  const h = load({ browser: b, storage: theirs });
  assert.equal(h.ev('S'), null, 'their network is not ours');
  b.log.length = 0;
  h.ev('UI.pitched=true;ACT.start({});ACT.mute();dayTick();save(true)');
  assert.deepEqual(b.log.filter(([, k]) => k.startsWith('sot-')), []);
  for (const [k, v] of Object.entries(theirs)) assert.equal(b.ls.get(k), v, k);
  assert.deepEqual(h.errors, []);
});
