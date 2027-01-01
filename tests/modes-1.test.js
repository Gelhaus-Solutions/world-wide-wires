// Modes, presets, rules, levels, badges and the calendar. (part 1 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── badges-variants ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Badge variants by ruleset preset (2.0): On-call earns the standard badge, Change Freeze a frosted one and BGP at
// 3 a.m. a fiery one; Sandbox and puzzles earn none. A harder preset upgrades a badge you already have.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// The preset is read from S.rules.preset until the ruleset feature lands with rulePreset().
const start = (ev, preset) => {
  ev("localStorage.removeItem('ww-badges');ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  if (preset) ev(`S.rules={preset:'${preset}'}`);
  ev("S.ach={};S.achP={};compute()");
};
const earnHello = (ev) => ev("S.pni.push({id:'x',net:'nfx',city:'fra',tier:0});compute();checkBadges()");
const hof = (ev) => JSON.parse(ev("localStorage.getItem('ww-badges')||'{}'"));

test('old saves and old halls of fame keep loading, as standard badges', () => {
  const { ev, errors } = load();
  start(ev);
  // a 1.x save: S.ach holds days, no S.achP; a 1.x hall of fame: {d, n} per badge
  ev("localStorage.setItem('ww-badges',JSON.stringify({hello:{d:'2025-01-02',n:'Old'},t1:{d:'2025-03-04',n:'Old'},junk:5}))");
  ev("const o=JSON.parse(JSON.stringify(S));o.ach={hello:12,t1:'400'};delete o.achP;S=migrate(o)");
  assert.equal(ev('S.achP.hello'), 'oncall');
  assert.equal(ev('S.ach.t1'), 400, 'days are numbers');
  assert.deepEqual(JSON.parse(ev("JSON.stringify(Object.keys(S.achP).sort())")), ['hello', 't1']);
  const h = JSON.parse(ev('JSON.stringify(hof())'));
  assert.equal(h.hello.v, 'oncall');
  assert.equal(h.hello.vs.oncall, '2025-01-02');
  assert.equal(h.junk, undefined, 'broken entries are dropped');
  // a hand-edited variant is not trusted
  ev("const o=JSON.parse(JSON.stringify(S));o.achP={hello:'lava',t1:'bgp'};S=migrate(o)");
  assert.equal(ev('S.achP.hello'), 'oncall');
  assert.equal(ev('S.achP.t1'), 'bgp');
  ev("localStorage.setItem('ww-badges','[1,2]')");
  assert.equal(ev('JSON.stringify(hof())'), '{}');
  ev("UI.left='goals';UI.leftOpen=true;renderLeft()");
  // new games start with an empty variant map
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  assert.equal(ev('JSON.stringify(S.achP)'), '{}');
  assert.deepEqual(errors, []);
});

test('a variant named after an Object prototype key is not a variant', () => {
  const { ev, errors } = load();
  start(ev);
  for (const k of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    ev(`const o=JSON.parse(JSON.stringify(S));o.ach={hello:3};o.achP={hello:${lit(k)}};S=migrate(o)`);
    assert.equal(ev('S.achP.hello'), 'oncall', k);
    assert.equal(ev(`bvar(${lit(k)}).k`), 'oncall', `bvar(${k})`);
    ev(`S.rules={preset:${lit(k)}}`);
    assert.equal(ev('badgeVar()'), 'oncall', `badgeVar() under preset ${k}`);
  }
  ev("S.rules={preset:'oncall'};S.achP.hello='constructor';shareCanvas()");
  assert.deepEqual(errors, []);
});

})();

// ─── modes ─────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

test('sandbox: endless money, every unlock, nothing breaks, no badges', () => {
  const { ev, errors } = load();
  ev("ACT.modeSet({m:'sandbox'});ACT.start({})");
  assert.equal(ev("S.mode"), 'sandbox');
  assert.equal(ev("S.lvl"), ev("LEVELS.length"));
  assert.equal(ev("LEVELS.length"), 32);
  ev("S.cash=5;for(let i=0;i<120;i++)dayTick()");
  assert.ok(ev("S.cash") >= 1e8, 'money refills');
  assert.equal(ev("S.stats.incidents"), 0, 'no failures');
  assert.equal(ev("Object.keys(S.ach||{}).length"), 0, 'no badges in sandbox');
  assert.match(ev("document.getElementById('hAsn').textContent"), /Sandbox/);
  assert.deepEqual(errors, []);
});

test('traceroute shows hops, the exit and the AS path', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  ev("ACT.buildPop({city:'ams'});UI.via=null;openLinkModal('fra','ams');ACT.buildLink({tier:1});closeModal();ACT.buyTransit({city:'ams',net:'lvl',tier:1});ACT.buyIx({city:'fra',tier:1,signed:true});ACT.rs({city:'fra'});compute()");
  let r = JSON.parse(ev("JSON.stringify(traceroute('fra',{net:'nfx'}))"));
  assert.match(r.text, /traceroute to/);
  assert.match(r.text, /ams/, 'goes via Amsterdam to transit');
  assert.deepEqual(r.asPath.slice(0, 2), [ev('S.asn'), ev("NET.lvl.asn")]);
  r = JSON.parse(ev("JSON.stringify(traceroute('fra',{net:'akm'}))"));
  assert.match(r.why, /peering/i, 'open network over the IX route server');
  r = JSON.parse(ev("JSON.stringify(traceroute('ams',{city:'fra'}))"));
  assert.match(r.text, /fra/);
  ev("S.links[0].cut=S.day+3;compute()");
  r = JSON.parse(ev("JSON.stringify(traceroute('fra',{net:'nfx'}))"));
  assert.ok(/unreachable/.test(r.text) || /peering/i.test(r.why));
  ev("ACT.trace({city:'fra'})");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Traceroute/);
  ev("ACT.share()");
  assert.deepEqual(errors, []);
});

test('conferences: register, attend, and selective peers get easier for a while', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0");
  ev("S.day=confDay(CONFS.find(c=>c.c==='fra'),0)-20;ACT.leftTab({t:'deals'})");
  assert.match(ev("document.body.textContent"), /DENOG/);
  const key = ev("upcomingConfs(30).find(c=>c.c==='fra').key");
  ev(`ACT.confGo({key:'${key}'})`);
  const need0 = ev("(()=>{R.demTo.nfx=0;return peerOk('nfx','ix','fra').why})()");
  ev("for(let i=0;i<21;i++)dayTick()");
  assert.ok(ev("S.conf&&S.conf.until>S.day"), 'conference glow is on');
  const need1 = ev("(()=>{R.demTo.nfx=0;return peerOk('nfx','ix','fra').why})()");
  assert.notEqual(need0, need1, 'threshold dropped');
  ev("checkGoals()");
  assert.ok(ev("S.ach.hallway!==undefined"));
  assert.deepEqual(errors, []);
});

test('animations can be switched off, on or follow the system, and the choice sticks', () => {
  const { ev, errors } = load();
  ev("ACT.start({});ACT.menu()");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Settings/);
  ev("ACT.settings()");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Animations/);
  ev("ACT.animSet({v:'off'})");
  assert.equal(ev("document.documentElement.classList.contains('no-anim')"), true);
  assert.equal(ev("animOn()"), false);
  ev("floater(0,0,'x','#000')");
  assert.equal(ev("FLOATS.length"), 0, 'no floating text when off');
  assert.equal(ev("localStorage.getItem('ww-anim')"), 'off');
  ev("ACT.animSet({v:'on'})");
  assert.equal(ev("document.documentElement.classList.contains('anim-force')"), true);
  assert.equal(ev("animOn()"), true);
  ev("ACT.soundSet({v:'off'})");
  assert.equal(ev("UI.muted"), true);
  assert.deepEqual(errors, []);
});

test('the map draws at every zoom, with and without animations, without throwing', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;ACT.launchBB({city:'fra'});for(const c of ['ams','lon','nyc'])ACT.buildPop({city:c});UI.via=null;openLinkModal('fra','ams');ACT.buildLink({tier:1});closeModal();compute()");
  for (const z of [0.35, 0.8, 1.4, 3, 6]) ev(`cam.z=${z};draw(performance.now());draw(0)`);
  ev("ACT.animSet({v:'off'});frame(performance.now()+16)");
  assert.ok(ev("ctx&&ctx.calls.n") > 100, 'the canvas was actually drawn on');
  assert.deepEqual(errors, []);
});

test('RouteScript BGP: local-pref and prepending move transit, protected customers go first, the optimizer drafts a script', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  ev("ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'fra',net:'lvl',tier:1});ACT.coreUp();ACT.coreUp();ACT.buyTE();for(let i=0;i<30;i++)dayTick();compute()");
  const use = n => ev(`R.useT[S.transit.find(t=>t.net==='${n}').id]||0`);
  const p = JSON.parse(ev("JSON.stringify(teParse('prefer transit level tree\\navoid transit cogentle\\nprepend transit cogentle 2\\nprotect customers\\nprepend transit cogentle 9'))"));
  assert.equal(p.n, 4);
  assert.match(p.errors[0], /prepend 1 to 3/);
  assert.equal(p.up.lvl, 'prefer');
  assert.equal(p.prep.cog, 2);
  ev("S.te.script='prefer transit level tree';compute()");
  assert.ok(use('cog') < 1e-6 && use('lvl') > 0, 'local-pref sends everything to the preferred upstream');
  const tot = use('lvl');
  ev("S.te.script='prepend transit level tree 2';compute()");
  assert.ok(use('lvl') < tot * 0.5 && use('cog') > 0, 'prepending moves traffic off, but not all of it');
  assert.ok(Math.abs(use('lvl') + use('cog') - tot) < 0.5, 'nothing is lost');
  // Congest the city, then protect business customers: they keep their service, home users take the hit.
  ev("S.biz.push({id:uid(),city:'fra',city2:null,reqs:[],name:'Test DIA',type:'dia',bw:5,rate:600,mood:100,since:0});S.pops.fra.bb.d*=40;S.te.script='';compute()");
  const plain = ev("bizSf(S.biz[S.biz.length-1])");
  assert.ok(plain < 0.95, `the city is congested (${plain})`);
  ev("S.te.script='protect customers';compute()");
  assert.ok(ev("bizSf(S.biz[S.biz.length-1])") >= 0.95, 'protected customer stays happy (95%+ served)');
  assert.ok(ev("sfOf(R,'fra')") <= plain + 0.01, 'the city as a whole is not better off');
  const draft = ev('teOptimize()');
  assert.match(draft, /spill at 85%/);
  assert.match(draft, /protect customers/);
  assert.match(draft, /prefer transit cogentle/);
  assert.match(draft, /peers at DE-KICKS/);
  assert.equal(ev('teParse(teOptimize()).errors.length'), 0, 'the draft is a valid script');
  // With room to spare, protecting customers would only cost a second routing pass, so it is not suggested.
  ev("S.pops.fra.bb.d=5;S.te.script='';compute()");
  assert.ok(ev("sfOf(R,'fra')") >= 0.95);
  assert.doesNotMatch(ev('teOptimize()'), /protect customers/);
  ev("S.te.script='';ACT.teEdit();ACT.teOpt()");
  assert.match(ev("document.getElementById('teSrc').value"), /Suggested by the optimizer/);
  assert.deepEqual(errors, []);
});

test('#27 new networks get a random name, and "Another one" never repeats it', () => {
  const { ev, errors } = load();
  assert.ok(ev("NETWORK_NAMES.every(n=>n.length<=24)&&new Set(NETWORK_NAMES).size===NETWORK_NAMES.length"));
  const first = ev("document.getElementById('nmIn').value");
  assert.ok(ev(`NETWORK_NAMES.includes(${lit(first)})`));
  let prev = first;
  for (let i = 0; i < 40; i++) {
    ev("ACT.randomName()");
    const now = ev("document.getElementById('nmIn').value");
    assert.notEqual(now, prev);
    prev = now;
  }
  ev("document.getElementById('nmIn').value='My Own Net';ACT.start({})");
  assert.equal(ev("S.name"), 'My Own Net');
  assert.deepEqual(errors, []);
});

test('iPhone home-screen app fills the screen when iOS reports a short viewport', () => {
  const { ev, dom, errors } = load();
  const w = dom.window;
  const set = (o, k, v) => Object.defineProperty(o, k, { value: v, configurable: true });
  set(w.navigator, 'userAgent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148');
  set(w.navigator, 'standalone', true);
  set(w, 'screen', { width: 390, height: 844 });
  set(w, 'innerWidth', 390); set(w, 'innerHeight', 797);   // one status bar short
  ev('resize()');
  assert.equal(ev("document.documentElement.classList.contains('iosfix')"), true);
  assert.equal(ev("document.documentElement.style.getPropertyValue('--app-h')"), '844px');
  assert.equal(ev('CH'), 844, 'the map is drawn to the real bottom');
  // landscape: the short side of the screen
  set(w, 'innerWidth', 844); set(w, 'innerHeight', 370);
  ev('resize()');
  assert.equal(ev('CH'), 390);
  // once fixed, iOS reports a full viewport: the fix must stay on, or the strip comes back
  set(w, 'innerWidth', 390); set(w, 'innerHeight', 844);
  ev('resize()');
  assert.equal(ev("document.documentElement.classList.contains('iosfix')"), true);
  assert.equal(ev('CH'), 844);
  // Safari in a tab leaves the page alone
  set(w.navigator, 'standalone', false); set(w, 'innerHeight', 700);
  ev('resize()');
  assert.equal(ev("document.documentElement.classList.contains('iosfix')"), false);
  assert.equal(ev('CH'), 700);
  assert.deepEqual(errors, []);
});

})();

// ─── new-game-speed ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#186 a saved game still continues at the speed it was saved at', () => {
  const a = load();
  a.ev("ACT.start({});ACT.speed({v:4});save(true)");
  const b = load({ storage: { 'ww-save-v1:main': a.ev("slotRaw(UI.slot)") } });
  assert.equal(b.ev('UI.speed'), 4);
  assert.deepEqual(a.errors, []);
  assert.deepEqual(b.errors, []);
});
})();
