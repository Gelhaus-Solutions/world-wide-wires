// Panels, folds, toasts, settings, help, search and the phone layouts. (part 1 of 3)
// One block per area, each in a function of its own so their names never clash.

// ─── big-numbers ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('money and bandwidth keep a readable unit past a billion dollars and a petabit', () => {
  const { ev, errors } = load();
  const f = x => ev(x);
  assert.equal(f('fmt$(1.5e6)'), '$1.50M');
  assert.equal(f('fmt$(250e6)'), '$250.0M');
  assert.equal(f('fmt$(999.97e6)'), '$1.00B');
  assert.equal(f('fmt$(1.2e9)'), '$1.20B');
  assert.equal(f('fmt$(-12.5e9)'), '-$12.5B');
  assert.equal(f('fmt$(120e9)'), '$120.0B');
  assert.equal(f('fmtG(2500)'), '2.50 Tbps');
  assert.equal(f('fmtG(999000)'), '999.0 Tbps');
  assert.equal(f('fmtG(999990)'), '1.00 Pbps');
  assert.equal(f('fmtG(12e6)'), '12.0 Pbps');
  // The map's fiber labels and the NOC graph axes use the short form.
  assert.equal(f('fmtCap(334000)'), '334T');
  assert.equal(f('fmtCap(1024000)'), '1P');
  assert.equal(f('fmtCap(3152700)'), '3.2P');
  assert.equal(f('fmtCap(400)'), '400G');
  assert.deepEqual(errors, []);
});
})();

// ─── help-search ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// How to play (95-modals/60-help.js): the glossary is an index of closed topics under a search box that filters them
// by heading or text as you type; the network menu keeps How to play and Export save one tap away as tiles.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');

const type = (p, q) => p.ev(`(()=>{const i=$('helpQ');i.value=${lit(q)};i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
const shown = (p) => JSON.parse(p.ev("JSON.stringify([...document.querySelectorAll('#helpGl details')].filter(d=>!d.hidden).map(d=>d.querySelector('summary').textContent))"));
const open = (p) => JSON.parse(p.ev("JSON.stringify([...document.querySelectorAll('#helpGl details')].filter(d=>d.open&&!d.hidden).map(d=>d.querySelector('summary').textContent))"));

test('How to play: every topic is there, closed, with the controls and the search box on top', () => {
  const p = load();
  p.ev('ACT.start({});ACT.help()');
  const all = shown(p);
  assert.ok(all.length >= 47, 'all topics listed');
  assert.equal(new Set(all).size, all.length, 'no two topics share a heading');
  for (const t of ['Eyeballs', 'POP', 'IP transit', 'Tier 1 / Tier 2', 'CDN', 'IX (Internet Exchange)', 'PNI', '95th percentile', 'LAGs']) assert.ok(all.includes(t), t);
  assert.deepEqual(open(p), [], 'topics start closed');
  assert.equal(p.ev("document.querySelectorAll('#helpGl details').length===document.querySelectorAll('#helpGl details>p').length"), true);
  assert.ok(p.ev("[...document.querySelectorAll('#helpGl details>p')].every(e=>e.textContent.length>40)"), 'every topic keeps its text');
  assert.match(p.ev("$('modalCard').textContent"), /Controls:/);
  assert.equal(p.ev("!!document.querySelector('#modalCard>.mhead #helpQ')&&!!document.querySelector('#modalCard>.mhead .x')"), true, 'search and close share the sticky head');
  assert.deepEqual(p.errors, []);
});

test('How to play: typing filters by heading or text, a short list opens itself, clearing restores the index', () => {
  const p = load();
  p.ev('ACT.start({});ACT.help()');
  const n = shown(p).length;
  type(p, 'eyeb');
  assert.ok(shown(p).includes('Eyeballs'));
  assert.ok(shown(p).length < n);
  type(p, '95TH');// case does not matter
  assert.deepEqual(shown(p), ['95th percentile']);
  assert.deepEqual(open(p), ['95th percentile'], 'the only hit opens');
  assert.equal(p.ev("$('helpNone').hidden"), true);
  type(p, 'forgiven');// only in the text of a topic, not in a heading
  assert.ok(shown(p).length >= 1 && shown(p).every(h => !/forgiven/i.test(h)));
  type(p, 'zzzqqq');
  assert.deepEqual(shown(p), []);
  assert.equal(p.ev("$('helpNone').hidden"), false);
  assert.match(p.ev("$('helpNone').textContent"), /zzzqqq/);
  type(p, '');
  assert.equal(shown(p).length, n);
  assert.deepEqual(open(p), [], 'what the search opened closes again');
  assert.equal(p.ev("$('helpNone').hidden"), true);
  // a topic the player opened stays open through a search
  p.ev("document.querySelector('#helpGl details').open=true");
  type(p, 'cdn');type(p, '');
  assert.deepEqual(open(p), ['Eyeballs']);
  assert.deepEqual(p.errors, []);
});

})();

// ─── landscape-layout ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A phone held sideways: the tab bar is a rail down the left edge, the sheets stand on the right from under the HUD to
// the bottom, and their handle hangs off the sheet's map side and works sideways. Portrait phones and desktops keep
// their layout.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const size = (ev, w, h, coarse = true) => ev(`innerWidth=${w};innerHeight=${h};window.matchMedia=q=>({matches:${coarse}&&/coarse/.test(q),addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});dispatchEvent(new Event('resize'))`);

test('which screens get side sheets', () => {
  const { ev, errors } = load();
  const at = (w, h, c) => { size(ev, w, h, c); return JSON.parse(ev('JSON.stringify([isPhone(),sideSheets()])')); };
  assert.deepEqual(at(844, 390, true), [true, true], 'a big phone on its side');
  assert.deepEqual(at(667, 375, true), [true, true], 'a small phone on its side');
  assert.deepEqual(at(740, 360, false), [true, true], 'a narrow short window');
  assert.deepEqual(at(390, 844, true), [true, false], 'a phone upright keeps bottom sheets');
  assert.deepEqual(at(1440, 900, false), [false, false], 'a desktop');
  assert.deepEqual(at(1024, 768, true), [false, false], 'a tablet');
  assert.deepEqual(errors, []);
});

test('a phone on its side wider than 760 px can close its sheet from the tab bar (it is not a tablet)', () => {
  const { ev, errors } = load();
  ev('ACT.start({});S.cash=1e8;UI.started=true');
  size(ev, 844, 390);
  ev("ACT.phoneTab({t:'goals'})");
  assert.equal(ev("$('left').classList.contains('closed')"), false, 'open');
  ev("ACT.phoneTab({t:'goals'})");
  assert.equal(ev("UI.leftOpen||!$('left').classList.contains('closed')"), false, 'closed');
  // A real tablet still keeps its left panel when nothing is selected.
  size(ev, 1000, 700, false);
  ev('UI.leftOpen=false;UI.sel=null;renderLeft()');
  assert.equal(ev("$('left').classList.contains('closed')"), false, 'tablets keep the panel');
  assert.deepEqual(errors, []);
});

test('the side handle: tap puts the sheet away, drag left widens, drag right narrows then closes', () => {
  const { ev, dom, errors } = load();
  ev('ACT.start({});S.cash=1e8;UI.started=true');
  size(ev, 844, 390);
  const w = dom.window;
  const drag = (sel, dx, dy = 0) => {
    const g = w.document.querySelector(sel);
    const o = { bubbles: true, pointerId: 7, clientX: 400, clientY: 200 };
    g.dispatchEvent(new w.PointerEvent('pointerdown', o));
    w.document.dispatchEvent(new w.PointerEvent('pointermove', { ...o, clientX: 400 + dx, clientY: 200 + dy }));
    w.document.dispatchEvent(new w.PointerEvent('pointerup', { ...o, clientX: 400 + dx, clientY: 200 + dy }));
  };
  ev("ACT.phoneTab({t:'nets'})");
  drag('#left>.grab', -80);
  assert.equal(ev("$('left').classList.contains('full')&&UI.leftOpen"), true, 'drag left widens');
  drag('#left>.grab', 80);
  assert.equal(ev("!$('left').classList.contains('full')&&UI.leftOpen"), true, 'drag right narrows first');
  drag('#left>.grab', 80);
  assert.equal(ev('UI.leftOpen'), false, 'then closes');
  ev("ACT.phoneTab({t:'goals'})");
  drag('#left>.grab', 0);
  assert.equal(ev("UI.leftOpen||!$('left').classList.contains('closed')"), false, 'a tap puts it away');
  ev("selectCity('fra')");
  assert.ok(ev('!!UI.sel'));
  drag('#panel>.grab', 2);
  assert.equal(ev('UI.sel'), null, 'the city sheet goes the same way');
  // Upright, the same handle still works up and down: a tap toggles the tall sheet, it does not close.
  size(ev, 390, 844);
  ev("selectCity('fra')");
  drag('#panel>.grab', 0, 0);
  assert.equal(ev("!!UI.sel&&$('panel').classList.contains('full')"), true, 'portrait tap: taller, still open');
  drag('#panel>.grab', 0, 60);
  assert.equal(ev("!!UI.sel&&!$('panel').classList.contains('full')"), true, 'portrait: drag down shrinks first');
  assert.deepEqual(errors, []);
});
})();

// ─── settle-resize ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('the late viewport checks after loading keep the world image unless the size really changed', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.nextFail=1e9;S.nextEvent=1e9");
  ev("WL.key='painted'");
  assert.equal(ev("resizeSettled()"), false, 'same size: nothing to do');
  assert.equal(ev("WL.key"), 'painted', 'the world image is kept, so the first tap does not wait for a repaint');
  ev("window.innerWidth=500;window.innerHeight=700");
  assert.equal(ev("resizeSettled()"), true, 'a size that settled late is picked up');
  assert.equal(ev("WL.key"), null, 'and the world image is repainted for it');
  assert.equal(ev("CW+'x'+CH"), '500x700');
  assert.equal(ev("resizeSettled()"), false, 'once');
  assert.deepEqual(errors, []);
});
})();
