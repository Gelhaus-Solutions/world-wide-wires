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

test('Change Freeze earns frosted badges and BGP at 3 a.m. fiery ones, shown in the toast and the list', () => {
  for (const [p, name, cls] of [['freeze', /Freeze-dried/, 'v-freeze'], ['bgp', /Forged at 3 a\.m\./, 'v-bgp']]) {
    const { ev, dom, errors } = load();
    start(ev, p);
    ev("window.__t=[];const _t=toast;toast=(h,...a)=>{window.__t.push(h);return _t(h,...a);}");
    earnHello(ev);
    assert.equal(ev('S.achP.hello'), p);
    assert.match(ev("window.__t.join(' ')"), name, `${p}: the toast names the variant`);
    ev("UI.left='goals';UI.leftOpen=true;UI.sel=null;renderLeft();ACT.leftFold({k:'badges'})");
    const card = dom.window.document.querySelector(`#leftBody .bdg.on.${cls}`);
    assert.ok(card, `${p}: the badge list shows the variant`);
    assert.match(card.textContent, name);
    assert.equal(hof(ev).hello.v, p, 'remembered on this device');
    assert.deepEqual(errors, []);
  }
});

test('a harder preset upgrades a badge, an easier one never downgrades it', () => {
  const { ev, errors } = load();
  start(ev, 'freeze');
  earnHello(ev);
  const day = ev('S.ach.hello');
  ev("window.__t=[];const _t=toast;toast=(h,...a)=>{window.__t.push(h);return _t(h,...a);}");
  ev("S.rules.preset='oncall';checkBadges()");
  assert.equal(ev('S.achP.hello'), 'oncall', 'On-call beats Change Freeze');
  assert.match(ev("window.__t.join(' ')"), /Badge upgraded/);
  ev("S.day+=10;S.rules.preset='bgp';checkBadges()");
  assert.equal(ev('S.achP.hello'), 'bgp');
  assert.equal(ev('S.ach.hello'), day, 'the day it was first earned stays');
  ev("window.__t=[];S.rules.preset='freeze';checkBadges()");
  assert.equal(ev('S.achP.hello'), 'bgp', 'never downgraded');
  assert.equal(ev("window.__t.length"), 0, 'and no toast');
  const h = hof(ev).hello;
  assert.deepEqual(Object.keys(h.vs).sort(), ['bgp', 'freeze', 'oncall'], 'the collection holds every variant earned');
  assert.equal(h.v, 'bgp', 'the shelf shows the best one');
  assert.deepEqual(errors, []);
});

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

// ─── bankrupt-warnings ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A bankruptcy is never a mystery: a balloon loan is announced about two months, one month and a week before it takes
// its whole balance in one go (and says when that would sink you), the bankruptcy screen lists the day's bad news, and
// a young cloud's lost data costs at most a month of its revenue.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A balloon of amount over three months, taken today; days ticked one by one until it pops (or the game is lost).
function balloon(ev, amount, cash) {
  ev(`S.cash=${cash};S.nextFail=S.nextEvent=1e9;S.loans=[];S.loanOffers=[{id:'bl',bank:'balloon',amount:${amount},exp:S.day+20,covs:[],apr:0.12,term:3,pay:0,model:'balloon'}];ACT.takeLoan({id:'bl'});S.cash=${cash};S.log=[]`);
  const notes = [];
  for (let i = 0; i < 100 && ev("S.loans.some(l=>l.id==='bl')") && !ev('S.lost'); i++) {
    ev('dayTick();closeModal()');
    for (const e of JSON.parse(ev("JSON.stringify((S.log||[]).filter(e=>e.d===S.day&&/balloon/i.test(e.t)).map(e=>({d:e.d,k:e.k,t:e.t})))"))) notes.push(e);
  }
  return notes;
}

test('a balloon is announced two months, one month and a week ahead, with what it will take', () => {
  const { ev, errors } = load({ seed: 3 });
  ev("ACT.start({});S.rules=makeRules('freeze')");
  const start = ev('S.day');
  const notes = balloon(ev, 100000, 1e7);
  const warn = notes.filter(e => /is due in about/.test(e.t)), pop = notes.find(e => /popped/.test(e.t));
  assert.ok(pop, 'it popped');
  assert.deepEqual(warn.map(e => pop.d - e.d).map(x => (x >= 58 && x <= 62 ? 60 : x >= 28 && x <= 31 ? 30 : x)), [60, 30, 7], 'about 60, 30 and 7 days ahead');
  assert.ok(warn.every(e => e.k === '' && /About \$1\d\dk/.test(e.t)), 'with the amount, calm when it fits: ' + warn.map(e => e.t).join(' | '));
  assert.ok(start < warn[0].d);
  assert.deepEqual(errors, []);
});

test('a penalty on a balloon grows the balloon and never starts monthly payments (#531)', () => {
  const { ev, errors } = load({ seed: 3 });
  ev("ACT.start({});S.rules=makeRules('freeze');S.cash=1e7;S.nextFail=S.nextEvent=1e9;S.loans=[];S.loanOffers=[{id:'bl',bank:'balloon',amount:500000,exp:S.day+20,covs:['oddpops'],apr:0.12,term:24,pay:0,model:'balloon'}];ACT.takeLoan({id:'bl'})");
  ev("ACT.buildPop({city:'ams'})");
  assert.equal(ev('COVS.oddpops.ok()'), false, 'the condition is broken');
  const bal0 = ev("S.loans.find(l=>l.id==='bl').bal");
  for (let i = 0; i < 26; i++) ev('dayTick();closeModal()');
  const l = JSON.parse(ev("JSON.stringify(S.loans.find(l=>l.id==='bl'))"));
  assert.equal(l.breach >= 10, true, 'the penalty came');
  assert.ok(l.bal > bal0, 'the fee is added to what is owed');
  assert.equal(l.pay, 0, 'still nothing to pay each month');
  ev('compute()');
  assert.equal(ev('R.cost.loans'), 0, 'no loan payments in the costs');
  // A save from before the fix carries a monthly payment on its balloon: it loads without one.
  ev("const o=JSON.parse(JSON.stringify(S));o.loans.find(l=>l.id==='bl').pay=31337;S=migrate(o)");
  assert.equal(ev("S.loans.find(l=>l.id==='bl').pay"), 0);
  assert.deepEqual(errors, []);
});

})();

// ─── call-the-bank ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Calling a bank (#251). rating() comes from revenue and costs, so the tests pin it and the revenue to the case at hand:
// what is under test is what a rating gets you, not how a rating is earned.
function game(t, rt = 'AAA', rev = 5e6) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(`ACT.start({});closeModal();UI.speed=0;S.nextFail=S.nextEvent=1e9;S.loanOffers=[];S.loans=[];window.__rt=${lit(rt)};rating=()=>window.__rt;R.revMo=${rev};`);
  return h;
}
// Arrays from the page belong to another realm: JSON brings them over, so deepEqual compares what is in them.
const json = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));
const offers = (ev) => json(ev, 'S.loanOffers');
const bank = (ev) => { ev('ACT.bank({})'); return ev("$('bankCard').textContent"); };
const buttons = (ev) => { ev('ACT.bank({})'); return json(ev, "[...document.querySelectorAll('#bankCard [data-act=\"callBank\"]')].map(b=>[JSON.parse(b.dataset.args).amount,b.disabled])"); };

test('each rating gets its own bank, rate, conditions and payment, and better credit is never worse', (t) => {
  const { ev, errors } = game(t);
  const seen = {};
  for (const rt of ['AA', 'AAA']) {
    ev(`window.__rt='${rt}';ACT.callBank({amount:1e6})`);
    const [o] = offers(ev);
    seen[rt] = o;
    assert.equal(o.amount, 1e6);
    assert.equal(o.term, 36);
    assert.equal(o.exp, ev('S.day') + 25);
    assert.equal(o.pay, ev(`Math.round(annuity(1e6,${o.apr},36))`));
    assert.ok(!o.share, 'no slice of revenue on a called loan');
    assert.equal(ev(`rIdx(window.__rt)>=rIdx(BANKS['${o.bank}'].min)`), true, 'the bank would lend at this rating');
    assert.equal(ev(`${lit(o.covs)}.every(c=>!!COVS[c])`), true, 'conditions the game knows');
  }
  assert.deepEqual([seen.AA.bank, seen.AAA.bank], ['gs', 'gs']);
  assert.deepEqual([seen.AA.apr, seen.AAA.apr], [0.075, 0.06]);
  assert.equal(ev('S.loanOffers[0].covs!==CALL_TERMS.AAA.covs'), true, 'an offer has its own list, not the table');
  // The usual conditions, and weird ones on top: one at AAA, two at AA.
  assert.deepEqual(seen.AAA.covs, ['golf', ...json(ev, 'callOdd(CALL_TERMS.AAA)')]);
  assert.deepEqual(seen.AA.covs, ['golf', 'continents2', ...json(ev, 'callOdd(CALL_TERMS.AA)')]);
  assert.equal(seen.AAA.covs.length, 2);
  assert.equal(new Set(seen.AA.covs).size, 4, 'two different weird ones');
  assert.deepEqual(errors, []);
});

test('the limit is months of revenue by rating, less debt; equity is not debt', (t) => {
  const { ev, errors } = game(t, 'AA', 3e5); // 6 x 300k = 1.8M
  assert.deepEqual(buttons(ev), [[1e5, false], [5e5, false], [1e6, false], [5e6, true], [1e7, true]]);
  assert.match(bank(ev), /up to \$1\.80M more/);
  ev('ACT.callBank({amount:5e6})');
  assert.equal(offers(ev).length, 0, 'over the limit is refused as well as greyed out');
  ev('window.__rt="AAA"');
  assert.equal(ev('callLimit(CALL_TERMS.AAA)'), 2.4e6);

  ev("window.__rt='AA';S.loans.push({id:'l1',bank:'db',bal:9e5,covs:[],amount:9e5,start:S.day,left:12,apr:.1,pay:1})");
  assert.deepEqual(buttons(ev), [[1e5, false], [5e5, false], [1e6, true], [5e6, true], [1e7, true]]);
  ev("S.loans.push({id:'l2',bank:'vult',bal:0,amount:7e6,share:.1,covs:[],start:S.day})");
  assert.equal(ev('callLimit(CALL_TERMS.AA)'), 9e5, 'an investor is not a creditor, whatever their bal says');
  ev("S.loans.find(l=>l.id==='l2').bal=7e6");
  assert.equal(ev('callLimit(CALL_TERMS.AA)'), 9e5);
  ev("S.loans[0].bal=9e9");
  assert.equal(ev('callLimit(CALL_TERMS.AA)'), 0, 'never below zero');
  assert.match(bank(ev), /up to \$0 more/);
  assert.deepEqual(errors, []);
});

test('only the amounts on the buttons can be asked for', (t) => {
  const { ev, errors } = game(t);
  for (const a of ['"1000000"', '-1e6', '0', '123456', '1e12', 'NaN', 'null', '{}', 'undefined']) {
    ev(`ACT.callBank({amount:${a}})`);
    assert.equal(offers(ev).length, 0, String(a));
  }
  assert.deepEqual(buttons(ev).map((b) => b[0]), [1e5, 5e5, 1e6, 5e6, 1e7]);
  assert.deepEqual(errors, []);
});

test('calling moves no money; taking the offer makes an ordinary loan', (t) => {
  const { ev, errors } = game(t);
  ev('S.cash=1000;ACT.callBank({amount:1e6})');
  assert.equal(ev('S.cash'), 1000);
  assert.equal(ev('S.loans.length'), 0);
  assert.equal(ev('$("hBank").hidden'), false, 'the badge counts it straight away, paused or not');
  assert.equal(ev('JSON.parse(slotRaw(UI.slot)).loanOffers.length'), 1, 'saved right away');
  assert.match(bank(ev), /Offers.*Goldman Sacks\$1\.00M/s, 'the offer is on its card');
  ev('ACT.takeLoan({id:S.loanOffers[0].id})');
  assert.equal(ev('S.cash'), 1000 + 1e6);
  assert.equal(offers(ev).length, 0);
  const l = ev('S.loans[0]');
  assert.equal(l.bal, 1e6);
  assert.equal(l.apr, 0.06);
  assert.equal(l.left, 36);
  assert.equal(l.share, 0);
  assert.equal(l.call, undefined);
  ev('S.cash=1e7;for(let m=0;m<40&&S.loans.length;m++){loanTick(S.day+=31);R.revMo=5e6;}');
  assert.ok(ev('S.loans.length===0||S.loans[0].left<36'), 'it pays down like any other');
  assert.deepEqual(errors, []);
});

test('calling rolls no dice: the game after it goes on exactly the same', (t) => {
  const run = (call) => {
    const { ev, dom, errors } = load();
    t.after(() => dom.window.close());
    ev(`ACT.start({});closeModal();UI.speed=0;rating=()=>'AAA';R.revMo=5e6;window.__n=0;const mr=Math.random;Math.random=function(){window.__n++;return mr();};`);
    if (call) ev('ACT.callBank({amount:1e5})');
    assert.deepEqual(errors, []);
    return [ev('window.__n'), ev('Math.random()')];
  };
  assert.deepEqual(run(true), run(false));
});

test('a save holding a called offer loads, and the offer can still be taken', (t) => {
  const { ev, errors } = game(t);
  ev('ACT.callBank({amount:5e5})');
  ev('window.__s2=migrate(JSON.parse(JSON.stringify(S)));S=__s2;compute();');
  assert.equal(offers(ev).length, 1);
  ev('ACT.bank({});ACT.takeLoan({id:S.loanOffers[0].id})');
  assert.equal(ev('S.loans[0].amount'), 5e5);
  // An offer from a save that names no bank we know is dropped by sanitize, called or not.
  ev("window.__s3=JSON.parse(JSON.stringify(S));__s3.loanOffers=[{id:'x',bank:'nope',call:1,amount:1,covs:[],exp:1e9}];S=migrate(__s3);compute();");
  assert.equal(offers(ev).length, 0);
  assert.deepEqual(errors, []);
});

})();

// ─── conference-quiet ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #101: once you have made Tier 1, conferences stop announcing themselves: no 30-day reminders, no report when one
// happens, no note from the sales engineer who booked it. What they do is unchanged, and the Deals panel still lists them.
// Nothing pops up, but the notices are kept in the NOC log like any other; de-peerings go the same way.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = t1 => {
  const r = load();
  r.ev("ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  r.ev(t1 ? 'S.done.t1=1' : 'delete S.done.t1');
  // Record every notification the conference code raises (toasts land in the NOC log too, so this catches both).
  r.ev("window.__t=[];const __o=toast;toast=(h,...a)=>{__t.push(String(h));return __o(h,...a)}");
  return r;
};
// A non-capacity conference: the day 30 days before it, and the day itself.
const CF = "CONFS.find(c=>!c.cap)";
const run = (ev, reg) => ev(`(()=>{const cf=${CF},d=confDay(cf,0),k=confKey(cf,0);
  S.day=d-30;confTick(d-30);${reg ? "S.confReg[k]=true;" : ''}S.day=d;confTick(d);return JSON.stringify(window.__t)})()`);

test('#101 after Tier 1, conferences say nothing, but attending still works and the Deals panel still lists them', () => {
  const { ev, errors } = setup(true);
  const t = JSON.parse(run(ev, true));
  assert.deepEqual(t, [], 'no reminder and no report');
  assert.doesNotMatch(ev("document.getElementById('toasts').textContent"), /in 30 days|shook a lot of hands/, 'nothing pops up');
  assert.ok(ev("S.log.some(e=>/comes to .* in 30 days/.test(e.t))"), 'the reminder is in the NOC log');
  assert.ok(ev("S.log.some(e=>/You shook a lot of hands/.test(e.t))"), 'and so is the report');
  assert.ok(ev('!!(S.conf&&S.conf.until>S.day)'), 'the conference still gave its glow');
  assert.ok(ev(`(()=>{S.day=confDay(${CF},1)-20;return /Attend/.test(confSection())})()`), 'still listed in Deals');
  assert.deepEqual(errors, []);
});

test('after Tier 1, a de-peering and the peering spat are in the NOC log, not in a toast', () => {
  for (const t1 of [false, true]) {
    const { ev, errors } = setup(t1);
    const ix = ev('Object.keys(XIXM)[0]');
    ev(`S.nextFail=S.nextEvent=S.day+99;S.peers['ggl@${ix}']=true;window.snub=()=>({why:'Testing.'});dayTick()`);
    assert.equal(ev(`'ggl@${ix}' in S.peers`), false, 'the session ends either way');
    assert.equal(ev('S.stats.depeered'), 1, 'and still counts');
    assert.ok(ev("S.log.some(e=>/de-peered you/.test(e.t))"), 'in the NOC log either way');
    assert.equal(/de-peered you/.test(ev("document.getElementById('toasts').textContent")), !t1, t1 ? 'quiet' : 'a toast before Tier 1');
    // The spat is between Cogentle and Goggle: it only comes up for someone who buys transit from Cogentle, and it
    // is the last event on the list then, so the highest draw picks it.
    ev("document.getElementById('toasts').innerHTML='';ACT.buyTransit({city:'fra',net:'cog',tier:1});document.getElementById('toasts').innerHTML='';const __r=Math.random;Math.random=()=>0.999;try{fireEvent();}finally{Math.random=__r;}");
    assert.ok(ev("S.ev.depeer>S.day&&S.inc.some(i=>i.type==='depeer')"), 'the spat still happens, with its incident in the NOC');
    assert.ok(ev("S.log.some(e=>/Peering spat/.test(e.t)||/Peering spat/.test(e.h))"), 'in the NOC log either way');
    assert.equal(/Peering spat/.test(ev("document.getElementById('toasts').textContent")), !t1);
    assert.deepEqual(errors, []);
  }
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

test('the guided tutorial walks through the first steps and can be skipped', () => {
  const { ev, dom, errors } = load();
  dom.window.__TUBES_TUT__ = true;
  ev("localStorage.removeItem('ww-tut');ACT.start({})");
  assert.equal(ev("document.getElementById('coach').hidden"), false);
  assert.match(ev("document.getElementById('coach').textContent"), /Launch broadband/);
  ev("ACT.launchBB({city:S.home});renderAll()");
  assert.match(ev("document.getElementById('coach').textContent"), /Step 2/);
  ev("ACT.tutSkip()");
  assert.equal(ev("document.getElementById('coach').hidden"), true);
  assert.equal(ev("localStorage.getItem('ww-tut')"), '1');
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
