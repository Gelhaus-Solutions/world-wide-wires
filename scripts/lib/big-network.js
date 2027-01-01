// The big network: a late game with a POP in every city you can build in, 1,060 lines, 850 direct connections, 1,750 cache boxes and
// 630 contracts, healthy and earning. Built by playing the game's own actions in a loaded page with a seeded
// Math.random, so it comes out the same every time. scripts/big-network.js writes it to a file, which takes many minutes.
// homes: the share of a city's people its broadband starts with.
const TARGET = { pops: 520, links: 1060, pni: 850, caches: 1750, biz: 630, homes: 0.6 };

// Order a wave the way a player would; false when there is no way.
function addWave(a, b, tier) {
  const n = S.links.length;
  UI.pending = null; UI.via = null; UI.lmode = 'wave'; UI.route = 'diverse';
  try { openLinkModal(a, b); ACT.buildLink({ tier }); } catch (e) { /* no such way */ }
  closeModal();
  return S.links.length > n;
}

// Runs inside the page: only the game's globals are in scope.
function build(T) {
  const say = window.__say || (() => {});
  UI.pitched = true;
  ACT.start({});
  S.cash = 2e11; S.lvl = LEVELS.length; S.won = true; S.tut = null;
  for (const g of GOALS) S.done[g.id] = 0;
  const top = RG.findIndex((r) => r.lvl === Math.max(...RG.map((x) => x.lvl)) && r.maxP === PORT.length - 1);
  // The biggest cities first; China's need the licence.
  const cities = ALLC.filter((c) => !CITY[c].ixOnly && !CITY[c].off).sort((a, b) => !!CITY[a].cn - !!CITY[b].cn || CITY[b].P - CITY[a].P || (a < b ? -1 : 1)).slice(0, T.pops);
  if (cities.some((c) => CITY[c].cn)) S.cnLic = { state: 'ok' };
  for (const c of cities) {
    if (!S.pops[c]) ACT.buildPop({ city: c });
    const p = S.pops[c];
    if (!p) continue;
    p.rgen = top >= 0 ? top : RG.length - 1; p.routers = RMAX;
  }
  const pops = Object.keys(S.pops);
  // Homes as a source of traffic in every third city.
  pops.forEach((c, i) => { if (i % 3 === 0) { ACT.launchBB({ city: c }); const p = S.pops[c]; if (p.bb) p.bb.d = CITY[c].P * 0.15; } });

  // Drawing the whole map after every order would take far longer than the orders themselves.
  const draw = renderAll, keep = save, dash = renderDash;
  renderAll = () => {}; save = () => {}; renderDash = () => {};
  say('cities');
  // Backbone: each city joins the nearest one already connected (a tree), then each gets its nearest unconnected
  // neighbours, then long hauls between the biggest cities.
  const near = {};
  for (const a of pops) near[a] = pops.filter((b) => b !== a).map((b) => [b, kmBetween(a, b)]).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
  const joined = new Set([S.home]);
  const waiting = pops.filter((c) => c !== S.home);
  while (waiting.length) {
    let best = null;
    for (const a of waiting) { const b = near[a].find((x) => joined.has(x)); const d = b ? kmBetween(a, b) : Infinity; if (!best || d < best[2]) best = [a, b, d]; }
    const [a, b] = best;
    waiting.splice(waiting.indexOf(a), 1);
    if (!addWave(b, a, 4)) for (const x of near[a].filter((x) => joined.has(x)).slice(0, 40)) if (addWave(x, a, 4)) break;
    joined.add(a);
  }
  say('tree');
  const hubs = pops.slice(0, 60);
  for (let i = 0; i < 160 && S.links.length < T.links - 120; i++) {
    const a = hubs[Math.floor(Math.random() * hubs.length)], b = hubs[Math.floor(Math.random() * hubs.length)];
    if (a !== b && !pairLinks(a, b).length) addWave(a, b, 4);
  }
  for (let k = 0; k < 6 && S.links.length < T.links - 60; k++)
    for (const a of pops) {
      if (S.links.length >= T.links - 60) break;
      const b = near[a].slice(0, 8).find((x) => !pairLinks(a, x).length);
      if (b) addWave(a, b, 3);
    }

  say('backbone');
  // No Cogentle: some contracts refuse it anywhere on the network.
  const sellers = (c) => NETS.filter((n) => n.id !== 'cog' && n.price && n.pops.includes(c) && (n.type === 't1' || n.type === 't2'));
  for (const c of pops.slice(0, 80)) for (const t of sellers(c).slice(0, 2)) ACT.buyTransit({ city: c, net: t.id, tier: 3 });
  for (const c of pops) for (const x of ixIdsIn(c)) {
    try { ACT.buyIx({ city: x, tier: 3 }); } catch (e) { /* not on sale */ }
    if (S.dk && S.dk.q) S.dk.q = null;
    closeModal();
    if (S.ixp[x] !== undefined && !S.rs[x]) ACT.rs({ city: x });
  }
  compute();
  // Direct connections where a network is present, spread over the networks, and cache boxes from every CDN.
  const at = NETS.filter((n) => !n.tail).map((n) => [n, pops.filter((c) => n.pops.includes(c))]);
  for (let round = 0; round < 60 && S.pni.length < T.pni; round++)
    for (const [n, cs] of at) { if (S.pni.length >= T.pni) break; const c = cs[round]; if (c) S.pni.push({ id: 'p' + n.id + '_' + c, net: n.id, city: c, tier: 3, n: 1, site: 'a' }); }
  const cdns = NETS.filter((n) => n.cache);
  for (let k = 1; k <= 8 && S.caches.length < T.caches; k++)
    for (const c of pops) for (const n of cdns) if (S.caches.length < T.caches && (k === 1 || S.pops[c].bb)) S.caches.push({ id: 'c' + k + n.id + '_' + c, city: c, net: n.id, site: 'a' });
  say('peering and caches');
  // Contracts: take what calls until there are enough.
  for (let i = 0; i < 20000 && S.biz.length < T.biz; i++) {
    S.offers = [];
    spawnOffer();
    const o = S.offers[0];
    if (o && bHas(o)) ACT.accept({ id: o.id });
  }
  S.offers = [];
  say('contracts');

  // Capacity where it is short: a second line beside each of the fullest.
  compute();
  const full = () => S.links.map((l) => [l, (R.load[l.id] || 0) / Math.max(1, capOf(l))]).sort((a, b) => b[1] - a[1]);
  for (let round = 0; round < 12 && S.links.length < T.links; round++) {
    let added = 0;
    for (const [l, u] of full()) {
      if (S.links.length >= T.links || added >= 15 || u < 0.5) break;
      if (addWave(l.a, l.b, 4)) added++;
    }
    if (!added) break;
    compute();
  }
  for (let k = 0; S.links.length < T.links && k < pops.length; k++) if (pairLinks(pops[k], near[pops[k]][0]).length < 2) addWave(pops[k], near[pops[k]][0], 3);

  say('capacity');
  renderAll = draw; save = keep; renderDash = dash;
}

// The network as a player would leave it running: homes in every city, the contracts topped up once the routes are
// there to meet what they ask, and in each POP only the routers its ports and traffic need.
function settle(T) {
  const say = window.__say || (() => {});
  const draw = renderAll, keep = save, dash = renderDash;
  renderAll = () => {}; save = () => {}; renderDash = () => {};
  const quiet = (days) => { for (let d = 0; d < days; d++) { S.nextFail = S.day + 99; S.nextEvent = S.day + 99; dayTick(); } };
  const pops = Object.keys(S.pops);
  pops.forEach((c) => { if (!S.pops[c].bb) ACT.launchBB({ city: c }); const p = S.pops[c]; if (p.bb) p.bb.d = CITY[c].P * T.homes; });
  quiet(30);
  say('quiet');
  // Signs an offer without recalculating the whole network each time, as the sales desk does (38-sales-desk.js). One-off
  // events stay few: the network is for playing on, and they end.
  const sign = (o) => {
    const T0 = BIZ_T[o.type];
    if (!bHas(o) || offerCut(o) || (T0.event && (S.day >= o.start || S.biz.filter((b) => BIZ_T[b.type].event).length >= 12))) return false;
    if (o.type === 'wwave') { const l = S.links.find((x) => x.id === o.link); if (!l || freeCh(l) < o.slots) return false; }
    S.biz.push(clSign(offerCustomer(o)));
    return true;
  };
  // Take what calls until there are enough, again once the lines have room for more.
  const topUp = () => {
    for (let i = 0; i < 20000 && S.biz.length < T.biz; i++) {
      S.offers = [];
      spawnOffer();
      if (S.offers[0]) sign(S.offers[0]);
    }
    S.offers = [];
    compute();
  };
  topUp();
  say('topped up');
  // Every wave at the smallest speed that keeps it under 70%, on routers that can carry any of them meanwhile.
  const models = RG.map((r, g) => g).filter((g) => RG[g].v === 'arrrhipster');
  const big = models.reduce((a, g) => (RG[g].cap > RG[a].cap ? g : a));
  for (const c of pops) { S.pops[c].rgen = big; S.pops[c].routers = RMAX; }
  const size = (second) => {
    compute();
    for (const l of S.links) {
      if (l.kind !== 'wave') continue;
      let t = 1;
      while (t < LT.length - 1 && LT[t].g * 0.7 < (R.load[l.id] || 0)) t++;
      if (t > l.tier) { try { ACT.upLink({ id: l.id, tier: t }); } catch (e) { /* not on sale */ } closeModal(); }
      else if (t < l.tier) { l.tier = t; l.mo = Math.round(waveMo(l.km, l.sub, t) * (l.mult || 1)); }
    }
    // Ports the same way: one size up or more members of a bundle.
    for (const [list, use, most] of [[S.transit, R.useT, LAG_MAX], [S.pni, R.usePni, PNI_LAG_RT]]) {
      for (const x of list) {
        const want = (use[x.id] || 0) / 0.7;
        let t = 2;
        while (t < PORT.length - 1 && PORT[t].g < want) t++;
        x.tier = t; x.n = Math.min(most, Math.max(1, Math.ceil(want / PORT[t].g)));
      }
    }
    // Where the fastest wave is still not enough, a second line beside it.
    if (second) {
      const short = S.links.filter((l) => l.kind === 'wave' && l.tier === LT.length - 1 && (R.load[l.id] || 0) > LT[l.tier].g * 0.95);
      for (const l of short.slice(0, 25)) addWave(l.a, l.b, 4);
    }
  };
  for (let pass = 0; pass < 4; pass++) {
    if (pass === 2) topUp();
    size(pass === 1 || pass === 2);
    say('pass ' + pass + ' links ' + S.links.length);
  }
  // Keep only contracts the game counts as served (10-day-tick.js), buying what their terms ask for where that can be
  // bought, and take new calls until there are enough again. Lines are sized again in between, to make room.
  const sound = (b, ids) => BIZ_T[b.type].event || (reqOk(b) && bizSf(b, ids) >= 0.95 && (!(b.latMax > 0) || REQS.lat.ok(b)) && (b.type !== 'scrub' || !scrubFar(b.city)));
  const prune = () => { compute(); const ids = linkIds(); S.biz = S.biz.filter((b) => sound(b, ids)); };
  const bought = ['gen', 'metro', 'nni', 'scrubbed', 'scrubnear'];
  const provide = (o) => {
    if ((o.reqs || []).some((k) => !bought.includes(k) && !REQS[k].ok(o))) return false;
    const cs = [o.city, o.city2].filter(Boolean);
    for (const k of o.reqs || []) {
      if (k === 'gen') cs.forEach((city) => ACT.addGen({ city }));
      if (k === 'metro') cs.forEach((city) => { if (S.pops[city] && !S.pops[city].site2) ACT.addSite({ city }); });
      if (k === 'nni' && S.pops[o.city] && !REQS.nni.ok(o)) {
        for (let tier = NNI.length - 1; tier >= 0 && !nniPort(o.city, o.prov); tier--) if (portOk(o.city, tier)) ACT.buyNni({ city: o.city, prov: o.prov, tier });
        for (let i = 0; i < LAG_MAX && nniPort(o.city, o.prov) && !REQS.nni.ok(o); i++) ACT.lagNni({ city: o.city, prov: o.prov, d: 1 });
      }
    }
    closeModal();
    return reqOk(o);
  };
  // A scrubbing center in every region, for the contracts that want one or want one nearby.
  for (const reg of new Set(pops.map((c) => CITY[c].reg))) ACT.buildScrub({ city: pops.find((c) => CITY[c].reg === reg), tier: SCRUB_TIERS.length - 1 });
  const refill = () => {
    prune();
    for (let round = 0; round < 30 && S.biz.length < T.biz; round++) {
      for (let i = 0, added = 0; i < 3000 && added < 60 && S.biz.length < T.biz; i++) {
        S.offers = [];
        spawnOffer();
        const o = S.offers[0];
        if (o && bHas(o) && provide(o) && sign(o)) added++;
      }
      prune();
      say('round ' + round + ' contracts ' + S.biz.length);
    }
    S.offers = [];
  };
  refill();
  size(true);
  refill();
  S.offers = [];
  compute();
  // In each POP the router model that costs least per month for its ports, speeds and traffic.
  for (const c of pops) {
    const p = S.pops[c], load = R.nodeLoad[c] || 0;
    const lt = Math.max(0, ...S.links.filter((l) => l.a === c || l.b === c).map((l) => l.tier || 0));
    const pt = Math.max(0, ...[...S.pni, ...S.transit].filter((x) => x.city === c).map((x) => x.tier), ...ixIdsIn(c).map((x) => S.ixp[x] || 0));
    let pick = null;
    for (const g of models) {
      if (RG[g].maxLT < lt || RG[g].maxP < pt) continue;
      const n = Math.max(2, Math.ceil(portsUsed(c, g) / RG[g].ports), Math.ceil((load * 1.4) / (RG[g].cap * coreCpu(c))));
      const mo = (n - 1) * ROUTER_MO + cageMo(n) + n * RG[g].mo;
      if (n <= RMAX && (!pick || mo < pick[2])) pick = [g, n, mo];
    }
    p.rgen = pick ? pick[0] : big;
    p.routers = pick ? pick[1] : RMAX;
  }
  // Long enough for the homes' demand to ramp up, so that it earns from the start.
  quiet(60);
  prune();
  S.nni = S.nni.filter((x) => nniUsed(x.city, x.prov) > 0);
  for (const b of S.biz) { b.mood = 100; b.pm = 100; b.warned = false; b.warn60 = false; }
  S.inc = []; S.offers = []; S.nextFail = S.day + 30; S.nextEvent = S.day + 30;
  S.cash = 5e8; S.name = 'Big Network';
  renderAll = draw; save = keep; renderDash = dash;
  after();
}

// What the network is like, for the script's summary and for tests of it.
function facts() {
  const util = S.links.map((l) => (R.load[l.id] || 0) / Math.max(1, capOf(l)));
  return {
    pops: Object.keys(S.pops).length, links: S.links.length, pni: S.pni.length, caches: S.caches.length, biz: S.biz.length,
    kinds: new Set(S.biz.map((b) => b.type)).size, transit: S.transit.length, ix: Object.keys(S.ixp).length,
    served: +(R.served / Math.max(1e-9, R.demand)).toFixed(3), demandGbps: Math.round(R.demand),
    revenue: Math.round(R.revMo), cost: Math.round(R.costMo), over95: util.filter((u) => u > 0.95).length,
  };
}

module.exports = {
  TARGET,
  build: (ev, target = TARGET) => { const t = JSON.stringify({ ...TARGET, ...target }); ev(`(()=>{${addWave};(${build})(${t});(${settle})(${t});})()`); },
  settle: (ev, target = TARGET) => ev(`(()=>{${addWave};(${settle})(${JSON.stringify({ ...TARGET, ...target })});})()`),
  facts: (ev) => JSON.parse(ev(`JSON.stringify((${facts})())`)),
};
