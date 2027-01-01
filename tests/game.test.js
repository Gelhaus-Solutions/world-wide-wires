const test = require('node:test');
const assert = require('node:assert/strict');
const { load, seed } = require('./harness');

test('every city sits on its landmass', () => {
  const { ev } = load();
  const off = ev("CITIES.filter(c=>!inPoly(c.x,c.y,LANDS.find(l=>l.id===c.land).pts)).map(c=>c.id).join()");
  assert.equal(off, '');
});

test('a year of scripted play stays healthy', () => {
  const { ev, errors } = load();
  seed(ev, 7);
  ev("ACT.start({})");
  ev("ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:1,signed:true});ACT.rs({city:'fra'})");
  ev("UI.pending={a:'fra',b:'ams'};ACT.buildLink({tier:1});ACT.launchBB({city:'ams'})");
  for (let d = 0; d < 360; d++) {
    ev('dayTick()');
    if (d % 30 === 0) ev("for(const o of S.offers.slice())if(S.pops[o.city]&&(!o.city2||S.pops[o.city2]))ACT.accept({id:o.id})");
  }
  assert.ok(ev('S.day') >= 360);
  assert.ok(Number.isFinite(ev('S.cash')), 'cash is a number');
  assert.ok(ev('R.served') > 0, 'traffic is flowing');
  assert.equal(ev("JSON.stringify(R).includes('NaN')||JSON.stringify(S).includes('null,null')"), false);
  assert.deepEqual(errors, []);
});

test('saves never resurrect a bankrupt game', () => {
  const { ev } = load();
  ev("ACT.start({});S.day=9;S.cash=-2e5;dayTick()");
  assert.equal(ev('S.lost'), true);
  assert.equal(ev('loadSave()'), null);
});

test('LAGs add members, capacity and cost to transit, IX ports and PNIs', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e7;S.lvl=4;S.pops.fra.rgen=2;for(const g of GOALS)S.done[g.id]=0");
  ev("ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:1,signed:true})");
  ev("const t=S.transit[0];window.__c0=S.cash;ACT.lagT({id:t.id,d:1});ACT.lagT({id:t.id,d:1});ACT.lagIx({city:'fra',d:1});compute()");
  assert.equal(ev('S.transit[0].n'), 3);
  assert.equal(ev("S.ixn.fra"), 2);
  assert.equal(ev("__c0-S.cash"), 1500 * 2 + ev("ixPortMo('fra',1)"), 'two transit members and one IX member were charged');
  assert.equal(ev("ixCap('fra')"), 190);
  assert.equal(ev("R.cost.transit>0"), true);
  ev("ACT.buyTransit({city:'fra',net:'cog',tier:2})");
  assert.equal(ev('S.transit[0].tier'), 2, 'upgrading a LAG upgrades every member');
  ev("ACT.lagT({id:S.transit[0].id,d:-1})");
  assert.equal(ev('S.transit[0].n'), 2);
  ev("for(let i=0;i<10;i++)ACT.lagT({id:S.transit[0].id,d:1})");
  assert.equal(ev('S.transit[0].n'), 8, 'capped at 8 members');
  ev("selectCity('fra');ACT.tab({t:'up'})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /8×400G LAG/);
  assert.deepEqual(errors, []);
});

test('goal rewards are paid once, even for goals finished on day 0', () => {
  const { ev } = load();
  ev("ACT.start({})");
  const c0 = ev('S.cash');
  ev("ACT.launchBB({city:'fra'})");
  const c1 = ev('S.cash');
  for (let i = 0; i < 5; i++) ev('after()');
  assert.equal(ev('S.cash'), c1, 'no repeated reward');
  assert.equal(c1 - c0, ev("GOALS.find(g=>g.id==='bb').r") - ev("bbCost('fra')"));
});

test('Stuttgart has only the Spätzle-IX: no transit, no PNIs', () => {
  const { ev } = load();
  assert.equal(ev("CITY.stg.ix"), 'Spätzle-IX');
  assert.equal(ev("NETS.filter(n=>n.pops.includes('stg')).length"), 0);
  ev('ACT.start({})');
  assert.ok(ev("ixMembers('stg').length") > 0, 'networks still peer at the exchange');
});

test('old saves load, and a stale flat DDoS object is repaired away', () => {
  const { ev } = load();
  ev("ACT.start({})");
  // An old save with a pre-1.17 flat attack (no vector) loads and the attack is dropped.
  const dropped = ev("const s=JSON.parse(JSON.stringify(S));s.ev={ddos:{city:'fra',until:9}};sanitize(s);s.ev.ddos===undefined");
  assert.equal(dropped, true, 'a vectorless attack is dropped');
  // A well-formed attack survives sanitize with its fields coerced.
  const kept = ev("const s=JSON.parse(JSON.stringify(S));s.ev={ddos:{city:'fra',vec:'dns',gbps:'80',until:9}};sanitize(s);JSON.stringify([s.ev.ddos&&s.ev.ddos.vec, s.ev.ddos&&s.ev.ddos.gbps])");
  assert.deepEqual(JSON.parse(kept), ['dns', 80], 'a shaped attack is kept, numbers coerced');
});

test('DDoS goal and badges unlock from the right state', () => {
  const { ev } = load();
  ev("ACT.start({});S.cash=1e8");
  const okg = id => ev(`GOALS.find(g=>g.id==='${id}').ok()`);
  const okb = id => ev(`BADGES.find(b=>b.id==='${id}').ok()`);
  assert.equal(okg('scrub'), false, 'the DDoS goal starts incomplete');
  ev("S.scrubs=[{city:'fra',tier:0}]");
  assert.equal(okg('scrub'), true, 'a scrubbing center completes the goal');
  assert.equal(okb('toaster'), false);
  ev("S.stats.ddosHeld=1"); assert.equal(okb('toaster'), true, 'weathering a DDoS earns Toaster Wrangler');
  ev("S.stats.ddosMonster=1"); assert.equal(okb('flood'), true, 'a multi-terabit hold earns Held the Flood');
  ev("S.transit.push({id:'t1',city:'fra',net:'cog',tier:1,n:1,site:'a',clean:true})");
  assert.equal(okb('cleanpipe'), true, 'a clean-pipe earns Clean Pipes');
  ev("S.pni.push({id:'p1',city:'fra',net:'ctc',tier:1,n:1,site:'a',sacrif:true})");
  assert.equal(okb('lamb'), true, 'a sacrificial PNI earns Sacrificial Lamb');
  // The hack-back win badge comes from the real action path.
  ev("S.ev.ddos={city:'fra',vec:'dns',gbps:50,until:S.day+3,entry:{k:'edge',lab:''},bh:false,start:S.day};const _r=Math.random;Math.random=()=>0.1;ACT.hackback();Math.random=_r");
  assert.equal(ev('S.stats.hackWin'), 1, 'a winning hack-back is recorded');
  assert.equal(okb('skynot'), true, 'and earns Skynot Smiles');
  assert.ok(ev("new Set(BADGES.map(b=>b.id)).size===BADGES.length"), 'badge ids stay unique');
  // The petabit badge needs a full 1 Pbps of served traffic.
  assert.equal(ev("R.served=999999;BADGES.find(b=>b.id==='petabit').ok()"), false, 'just under a petabit is not enough');
  assert.equal(ev("R.served=1e6;BADGES.find(b=>b.id==='petabit').ok()"), true, 'a petabit per second earns it');
});

test('the broadband panel shows what homes in that city really pay, not the base rate', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.buildPop({city:'del'})");
  assert.equal(ev('CITY.del.arpu'), 0.4);
  assert.match(ev("cityPanel('del')"), new RegExp('Pays \\' + ev('fmt$(EYE_RATE*CITY.del.arpu)') + ' per Gbps'), 'Delhi homes pay 40% of the base rate');
  assert.match(ev("cityPanel('fra')"), new RegExp('Pays \\' + ev('fmt$(EYE_RATE)') + ' per Gbps'), 'a city without its own rate pays the base rate');
  ev("const t=NETS.find(n=>n.price&&n.pops.includes('del'));ACT.buyTransit({city:'del',net:t.id,tier:1});ACT.launchBB({city:'del'});compute()");
  const rev = ev("fmt$(R.cityEye.del*sfOf(R,'del')*EYE_RATE*CITY.del.arpu)");
  assert.ok(ev("R.cityEye.del*sfOf(R,'del')") > 0);
  assert.ok(ev("cityPanel('del')").includes(rev + '/mo'), `revenue line matches what the month pays (${rev})`);
  assert.deepEqual(errors, []);
});

// Custom routing metrics: a fra–ams–par triangle where the direct fra–par link is normally shortest.
const triangle = (ev) => {
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  ev("for(const c of ['ams','par'])ACT.buildPop({city:c});const L=(a,b)=>{UI.via=null;openLinkModal(a,b);ACT.buildLink({tier:1});closeModal();};L('fra','ams');L('ams','par');L('fra','par');compute()");
  ev("window.FP=S.links.find(l=>(l.a==='fra'&&l.b==='par')||(l.a==='par'&&l.b==='fra')).id;window.FK=edgeKey(S.links.find(l=>l.id===FP));window.pmOf=()=>S.pairMet[FK];window.hops=()=>JSON.stringify(trPaths('fra').path('par').map(h=>h.l.id))");
};

test('a custom multiplier routes exactly like the matching preset', () => {
  const { ev, errors } = load();
  triangle(ev);
  assert.equal(ev("hops()"), JSON.stringify([ev("FP")]), 'direct link wins by default');
  ev("ACT.setMetric({id:FP,v:'avoid'})");
  const avoid = ev("JSON.stringify({h:hops(),load:R.load,served:R.served})");
  ev("ACT.setMetric({id:FP,v:'custom'})");
  assert.equal(ev("typeof S.pairMet[FK]"), 'object');
  const m = ev("pmOf()");
  assert.equal(m.k, 'f');
  assert.equal(m.v, 4, 'custom starts from the preset it replaces');
  assert.equal(ev("JSON.stringify({h:hops(),load:R.load,served:R.served})"), avoid);
  ev("ACT.setMetric({id:FP,v:'normal'})");
  assert.equal(ev("FK in S.pairMet"), false, 'presets drop the custom metric');
  assert.deepEqual(errors, []);
});

test('an absolute custom cost steers the path, and switching modes keeps the cost', () => {
  const { ev, errors } = load();
  triangle(ev);
  ev("ACT.setMetric({id:FP,v:'custom'});ACT.metricMode({id:FP,k:'w'})");
  const l = ev("S.links.find(l=>l.id===FP)");
  assert.equal(ev("pmOf().k"), 'w');
  assert.equal(ev("pmOf().v"), Math.round(l.km + 60), 'switching to cost keeps the effective metric');
  ev("ACT.selLink({id:FP});renderAll();$('metIn').value='65535';ACT.metricSet({id:FP})");
  assert.equal(ev("pmOf().v"), 65535);
  assert.ok(!JSON.parse(ev("hops()")).includes(ev("FP")), 'a huge cost sends traffic round via Amsterdam');
  ev("renderAll();$('metIn').value='1';ACT.metricSet({id:FP})");
  assert.equal(ev("hops()"), JSON.stringify([ev("FP")]));
  ev("ACT.metricMode({id:FP,k:'f'})");
  assert.equal(ev("pmOf().v"), 0.1, 'converted back to a multiplier, clamped to the minimum');
  assert.deepEqual(errors, []);
});

test('custom metric input is validated and clamped', () => {
  const { ev, errors } = load();
  triangle(ev);
  ev("ACT.setMetric({id:FP,v:'custom'});ACT.selLink({id:FP});renderAll()");
  ev("$('metIn').value='';ACT.metricSet({id:FP})");
  assert.equal(ev("pmOf().v"), 1, 'empty input changes nothing');
  ev("renderAll();$('metIn').value='9999';ACT.metricSet({id:FP})");
  assert.equal(ev("pmOf().v"), 100);
  ev("renderAll();$('metIn').value='0';ACT.metricSet({id:FP})");
  assert.equal(ev("pmOf().v"), 0.1);
  ev("ACT.metricMode({id:FP,k:'x'});ACT.setMetric({id:FP,v:'bogus'})");
  assert.equal(ev("typeof S.pairMet[FK]"), 'object');
  assert.deepEqual(errors, []);
});

test('custom metrics survive a save, and broken ones are repaired', () => {
  const { ev, errors } = load();
  triangle(ev);
  ev("ACT.setMetric({id:FP,v:'custom'});ACT.metricMode({id:FP,k:'w'});pmOf().v=777;S=migrate(JSON.parse(JSON.stringify(S)));compute()");
  assert.deepEqual(JSON.parse(ev("JSON.stringify(pmOf())")), { k: 'w', v: 777 });
  ev("S.pairMet[FK]={k:'zz',v:'lots'};S=migrate(JSON.parse(JSON.stringify(S)));compute()");
  assert.deepEqual(JSON.parse(ev("JSON.stringify(pmOf())")), { k: 'f', v: 1 });
  ev("S.pairMet[FK]={k:'w',v:1e9};S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("pmOf().v"), 65535);
  assert.deepEqual(errors, []);
});

test('preset buttons stay plain, and Custom explains the numbers, also on phones', () => {
  const { ev, dom, errors } = load();
  triangle(ev);
  for (const w of [1280, 390]) {
    ev(`window.innerWidth=${w};ACT.setMetric({id:FP,v:'normal'});ACT.selLink({id:FP});renderAll()`);
    const doc = dom.window.document;
    const btns = [...doc.querySelectorAll('#panel [data-act="setMetric"]')];
    assert.equal(btns.length, 5);
    const km = ev("S.links.find(l=>l.id===FP).km");
    assert.deepEqual(btns.map(b => b.textContent), ['Prefer', 'Normal', 'Avoid', 'Backup only', 'Custom']);
    assert.equal(doc.getElementById('metIn'), null);
    assert.doesNotMatch(doc.getElementById('panel').textContent, /times a multiplier/);
    ev("ACT.setMetric({id:FP,v:'custom'})");
    assert.ok(doc.getElementById('metIn'), `custom editor at ${w}px`);
    assert.ok(doc.querySelector('#panel [data-act="metricMode"]'));
    const txt = doc.getElementById('panel').textContent;
    assert.match(txt, /times a multiplier/);
    assert.match(txt, new RegExp(`Normal ×1 = ${Math.round(km + 60)}, Avoid ×4 = ${Math.round((km + 60) * 4)}`));
    assert.match(txt, /Multiplier: scales the distance cost/);
    assert.match(txt, /Cost on this link/);
    ev("ACT.metricMode({id:FP,k:'w'})");
    assert.match(doc.getElementById('panel').textContent, /Cost: the exact number/);
  }
  assert.deepEqual(errors, []);
});

test('a custom metric given to the whole city pair, like the presets, stays when a link goes on standby', () => {
  const { ev, errors } = load();
  triangle(ev);
  ev("UI.via=null;openLinkModal('fra','par');ACT.buildLink({tier:1});closeModal();compute()");
  ev("ACT.setMetric({id:FP,v:'custom'});ACT.metricMode({id:FP,k:'w'});ACT.selLink({id:FP});renderAll();$('metIn').value='65535';ACT.metricSet({id:FP});ACT.metricAll({id:FP})");
  const other = ev("S.links.find(l=>l.id!==FP&&edgeKey(l)===FK).id");
  assert.equal(ev(`linkMet(S.links.find(l=>l.id==='${other}')).v`), 65535, 'the second link between the cities shares it');
  ev(`ACT.setStandby({id:'${other}',on:1})`);
  assert.ok(!JSON.parse(ev("hops()")).includes(ev("FP")), 'the pair is still avoided');
  assert.equal(ev("pmOf().v"), 65535);
  // Removing every link of the pair drops the metric with it.
  ev("S.links=S.links.filter(l=>edgeKey(l)!==FK);prunePairMet()");
  assert.equal(ev("FK in S.pairMet"), false);
  assert.deepEqual(errors, []);
});


test('overlapping DDoS saves round trip and legacy attacks migrate safely', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.ev.ddos={city:'fra',vec:'dns',gbps:'80',until:7,start:0};delete S.ev.ddosMore;delete S.ddosStarts;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('ddosAll().length'), 1);
  assert.equal(ev('S.ev.ddos.gbps'), 80);
  assert.equal(ev('S.ev.ddosMore.length'), 0);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.ddosStarts)')), [0]);
  ev("S.ev.ddosMore=[{id:'overlap',city:'fra',vec:'ack',gbps:50,until:5,start:0,sla:['customer']},null,{city:'bad',vec:'dns'}, {city:'fra',vec:'unknown'}];S.ddosStarts=[0,'bad',Infinity,-9,99];S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('ddosAll().length'), 2);
  assert.equal(ev('S.ev.ddosMore[0].id'), 'overlap');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.ddosStarts)')), [0]);
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.equal(ev('R.ddos.length'), 2);
  assert.deepEqual(errors, []);
});

