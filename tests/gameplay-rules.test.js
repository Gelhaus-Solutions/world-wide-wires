// The game's design rules (.claude/skills/gameplay-rules/SKILL.md): one test per rule id, on the live data.
// A rule may only be broken by an entry in EXCEPTIONS below, with its reason. Never delete a check to make it pass.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Every exception names what breaks the rule and why. One per line, sorted within each rule.
const EXCEPTIONS = {
  // W2: countries with fewer than two consumer networks of their own, because real life has fewer.
  W2: {
    AD: 'Andorra Telecom is by law the only telecom operator',
    BN: "Since 2019 the state's UNN owns every network in Brunei; the retail brands have none of their own",
    CU: 'Cuba has one state operator (ETECSA); Cubacel is its own mobile brand',
    DJ: 'Djibouti Telecom is the monopoly for homes and phones',
    ER: "EriTel, the state's, is the only network in Eritrea",
    FM: 'FSM Telecom is the only operator on Pohnpei',
    GL: 'Greenland has one operator (Tusass), for homes, phones and the cables',
    KP: 'Star JV is the only network in North Korea',
    MC: "Monaco Telecom is the principality's only fixed and mobile operator",
    MH: 'the Marshall Islands have one telco (NTA)',
    PN: 'Pitcairn has no network at all: land your own cable (#124)',
    SH: 'St Helena has one operator (Sure South Atlantic)',
    TM: 'Turkmentelecom is the state gateway, and TMCell the state mobile operator behind it',
    TV: 'Tuvalu Telecommunications Corporation is the only telco',
    YE: "In Sanaa, YemenNet is the only internet gateway; the mobile operators' data goes through it",
  },
  // W3: cities nobody sells transit in.
  W3: {
    ivc: 'Invercargill waits for its AI campus; nobody sells transit there yet',
    jub: 'Nobody sells transit in Juba: MTN and Zain haul it in from abroad',
    pcn: 'Pitcairn: no cable, no network, land your own (#124)',
    prr: 'Prince Rupert is a remote town with no carrier in it',
    smr: 'San Marino buys its transit from Italian carriers in Bologna and Rimini; nobody sells it in the town',
    sre: "Sucre has no exchange or carrier facility: Bolivia's transit is bought in La Paz",
    stg: 'Stuttgart is the Only Spätzle-IX scenario city: peering only, by design (#114)',
    yfb: 'Iqaluit has no fiber, only satellite: land your own cable (the real plan runs from Nuuk)',
    yyj: 'Victoria buys from Telus and Rogers, consumer networks only in the game: link it from Vancouver',
  },
  // N3: networks in no founding Tier 1's customer cone. Old saves need PNIs with the founding five for Tier 1,
  // so anyone outside their cones has to be peered with directly.
  N3: {
    abb: 'Australians buy only from Australian carriers (#148)',
    atl: 'transit-free in India',
    bcd: 'transit-free in Canada',
    blg: 'Australian, buys from Telstraya (#148)',
    btt: 'transit-free incumbent',
    cht: 'transit-free in Taiwan',
    clr: 'America Movil, transit-free across Latin America',
    cmb: 'China (#59): reached through the Chinese carriers',
    cmc: 'transit-free incumbent',
    cos: 'Greek incumbent, peers for its own reach',
    ctc: 'China (#59)',
    cun: 'China (#59)',
    cxc: 'buys from Spectre-um, which is transit-free',
    drz: 'a transit-free Tier 2',
    ert: 'Russia: buys from Rostelecomedy (#70)',
    etc: 'Cuba: buys from Sparkly Seabone, a Tier 1 only for games since 1.12',
    ets: 'transit-free in the Gulf',
    ftr: 'buys from Very-Zone, which is transit-free',
    inp: 'Australian, buys from Toilet Paper Group (#148)',
    jio: 'transit-free in India',
    kdi: 'transit-free in Japan',
    ktt: 'Korea: sender pays, peer with it yourself',
    lgu: 'Korea: sender pays',
    lnt: 'Australian (#148)',
    lpt: 'Australian (#148)',
    meo: 'Portuguese incumbent, peers for its own reach',
    mgf: 'Russia: buys from Rostelecomedy (#70)',
    npt: 'Australian (#148)',
    opt: 'Australian, buys from SingTell (#148)',
    pnt: 'Australian (#148)',
    rtc: 'Russia (#70)',
    sgt: 'a transit-free Tier 2',
    skb: 'Korea: sender pays',
    spc: 'transit-free incumbent',
    stb: 'satellite: peers for its own reach',
    stc: 'transit-free in Saudi Arabia',
    stj: 'North Korea’s only links are China Unicorn and Rostelecomedy',
    teg: 'owns the land crossing; transit-free',
    tim: 'buys from Sparkly Seabone, a Tier 1 only for games since 1.12',
    tmt: 'buys from Sparkly Seabone, a Tier 1 only for games since 1.12',
    tmx: 'transit-free in Mexico',
    tmy: 'Malaysian incumbent, peers for its own reach',
    tpr: 'Australian (#148)',
    tsf: 'Indonesian incumbent, peers for its own reach',
    tsy: 'Australian, transit-free (#148)',
    ttk: 'transit-free in Turkey',
    ups: 'European cable group, peers for its own reach',
    vdp: 'a transit-free Tier 2',
    viv: 'transit-free in Brazil',
    vzn: 'transit-free incumbent',
  },
  // N7: an exchange port where the network has no PoP.
  N7: {
    'spl:hba': 'Speedyloop reaches Hobart’s exchange over its own backhaul but sells no transit there',
  },
  // M3: subsystems that annoy the player but read no rule.
  M3: {},
};

// The real names the puns are based on. No network, cable, exchange, data center, router or optic may be called one.
const REAL_NAMES = [
  // Tier 1s and carriers
  'AT&T', 'Bell Aliant', 'BICS', 'Cogent', 'EXA Infrastructure', 'GlobalConnect', 'GTT', 'Hurricane Electric', 'Level 3', 'Level3', 'Liquid', 'Liquid Intelligent Technologies', 'Lumen', 'Northwestel', 'NTT', 'Orange', 'PCCW', 'SaskTel', 'Seacom', 'Singtel', 'Sparkle', 'Tata', 'Tata Communications', 'Telia', 'Telxius', 'Tusass', 'Vodafone', 'Zayo',
  // content and clouds
  'Akamai', 'Alibaba Cloud', 'Amazon', 'Amazon Web Services', 'AWS', 'Baidu', 'ByteDance', 'Disney', 'Disney+', 'Cloudflare', 'Facebook', 'Fastly', 'Google', 'Hulu', 'Mercado Libre', 'Meta', 'Microsoft', 'Netflix', 'OVH', 'OVHcloud', 'Scaleway', 'Tencent', 'TikTok', 'VK', 'VKontakte', 'Yandex',
  // eyeballs and incumbents
  ', ', 'A1', 'A1 Telekom Austria', 'Afghan Telecom', 'Africell', 'Airtel', 'AIS', 'Algérie Télécom', 'Altibox', 'Altice', 'America Movil', 'Andorra Telecom', 'Angola Cables', 'Antel', 'Areeba', 'ASTCA', 'ATH Kiribati', 'Aussie Broadband', 'AWCC', 'Azercell', 'Aztelekom', 'Batelco', 'Belize Telemedia', 'Bell', 'Bell Canada', 'Belong', 'Beltelecom', 'Bemobile', 'Bezeq International', 'BH Telecom', 'Bhutan Telecom', 'Bitė', 'Bouygues', 'Bouygues Telecom', 'Brisanet', 'BT', 'BTC', 'Cable & Wireless', 'Cable Bahamas', 'Cablenet', 'Celtiis', 'Cenpac', 'Comores Telecom', 'Congo Telecom', 'Crnogorski Telekom', 'CST', 'Cyta', 'Earthlink', 'Econet', 'EPTC', 'EriTel', 'FL1', 'Free', 'FSM Telecommunications Corporation', 'Gabon Telecom', 'Gamtel', 'GETESA', 'GO', 'Guyana Telephone & Telegraph', 'Hoi Internet', 'Hormuud', 'Hrvatski Telekom', 'Kazakhtelecom', 'Kcell', 'Kyrgyztelecom', 'L", ', 'Lao Telecom', 'Libyana', 'LTT', 'Magticom', 'Mattel', 'Mauritel', 'MCI', 'Melita', 'MobiCom', 'Moldtelecom', 'Monaco Telecom', 'MPT', 'Muni', 'Natcom', 'Ncell', 'Nepal Telecom', 'Niger Telecoms', 'O!', 'Ocean Link', 'Ogero', 'One Albania', 'Partner', 'SAFITEL', 'SBIN', 'SFR', 'Silknet', 'Slovak Telekom', 'SMART', 'Smart Axiata', 'Somtel', 'Speednet', 'Star JV', 'Sudani', 'Sudatel', 'Syrian Telecom', 'Syriatel', 'Tashi InfoComm', 'TashiCell', 'TCI', 'Team Telecom Armenia', 'Telecel', 'Telecom Liechtenstein', 'Telecom Vanuatu', 'Telekom Slovenije', 'Telenet San Marino', 'Telesur', 'Telia Lietuva', 'Timor Telecom', 'TNM', 'Togocom', 'Tojiktelecom', 'touch', 'Turkmentelecom', 'Tuvalu Telecommunications Corporation', 'Ucom', 'Unified National Networks', 'Unitel', 'Univision', 'UNN', 'Uztelecom', 'YemenNet', 'Zain',
  // exchanges and data centers
  'AMS-IX', 'ANIX', 'Any2', 'ArmIX', 'BALT-IX', 'BCIX', 'BENIN-IX', 'BFIX', 'BHNIX', 'Borneo-IX', 'btIX', 'BY-IX', 'CAMIX', 'CIX', 'CNX', 'CoreSite', 'CyIX', 'DANIX', 'DE-CIX', 'DigiCo', 'Digital Realty', 'Equinix', 'France-IX', 'GABIX', 'GREX', 'HIX', 'Interxion', 'IRAQ-IXP', 'iseek', 'IX.br', 'ix.kw', 'IXP-GUINEE', 'IXP-HN', 'IXP.ge', 'IXP.mk', 'IXPN', 'JPIX', 'KAZ-GOV-IX', 'KG-IX', 'KIVIX', 'LebIX', 'LINX', 'LIONEX1', 'Manama IX', 'MD-IX', 'Michcom-IX', 'MISPA-IXP', 'MIXP', 'MLIX', 'NAPAfrica', 'NetIX', 'NEXTDC', 'NIX', 'NIX.SK', 'NIXA', 'NL-ix', 'npIX', 'RegPEX', 'SIX', 'SIX.SK', 'SIXP', 'SKNIX', 'SNS-IX', 'SUR-IX', 'SVGIX', 'Tehran IX', 'Telehouse', 'TGIX', 'TIX', 'TJ-IX', 'VIX.VU', 'VNIX-HN', 'WIX-NZ', 'WLG-IX',
  // cables
  '2Africa', 'ALBA-1', 'Amitié', 'AMX-1', 'Antigua-St.Kitts', 'Antillas 1', 'ARCOS', 'ARIMAO', 'B3JS', 'BDSNi', 'CADMOS', 'CARCIP', 'Caribbean Regional Communications Infrastructure Program', 'Caribbean-Bermuda U.S.', 'CBUS', 'Ceiba-1', 'Ceiba-2', 'CFX-1', 'DARE1', 'Darwin-Jakarta-Singapore Cable', 'Deep Blue One', 'Dunant', 'East Micronesia Cable', 'East-West Cable', 'Eastern Caribbean Fiber System', 'EllaLink', 'Epic Malta-Sicily Cable System', 'Equiano', 'FALCON', 'Fibralink', 'Gemini Bermuda', 'GlobeNet', 'GO-1', 'Gondwana-2', 'Grace Hopper', 'Greenland Connect', 'Greenland Connect North', 'Hibernia Express', 'ICN1', 'Indonesia Global Gateway', 'Interchange Cable Network 1', 'JUNO', 'Jupiter', 'MAREA', 'Matrix', 'Matrix Cable System', 'MAYA-1', 'MedNautilus', 'Melita 1', 'Mid-Atlantic Crossing', 'North West Cable System', 'Pacific Caribbean Cable System', 'Pacific Crossing', 'PC-1', 'PCCS', 'PEACE', 'Pipe Pacific Cable', 'PPC-1', 'SEA-H2X', 'SEA-ME-WE 6', 'SG-SCS', 'South American Crossing', 'Southern Caribbean Fiber', 'TGN-Pacific', 'Thailand-Indonesia-Singapore', 'TIS', 'TLSSC', 'Tuvalu Vaka Cable', 'UGARIT', 'Vaka', 'X-Link',
  // cable ships, their operators and maintenance clubs
  'ACMA', 'ASEAN Explorer', 'ASEAN Protector', 'ASEAN Restorer', 'Cable Innovator', 'Cable Retriever', 'Global Marine', 'Léon Thévenin', 'MECMA', 'Orange Marine', 'Pierre de Fermat', 'René Descartes', 'SEAIOCMA', 'Sophie Germain', 'Sovereign', 'Wave Sentinel', 'Yokohama Zone',
  // rockets and satellite networks (Pie in the Sky)
  'Blue Origin', 'Falcon 9', 'Falcon Heavy', 'Iridium', 'Kuiper', 'OneWeb', 'Project Kuiper', 'SpaceX', 'Starship', 'Starlink',
  // vendors
  'Arista', 'Brocade', 'Ciena', 'Cisco', 'Extreme Networks', 'Huawei', 'Infinera', 'Juniper', 'MikroTik', 'Nokia',
];

const { ev, errors } = load();
ev('ACT.start({})');
const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
const country = (cc) => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(cc); } catch (e) { return cc; } };
const fail = (id, bad, fix) => assert.deepEqual(bad, [], `${id}: ${bad.join('; ')}. ${fix}`);
const ex = (id, k) => Object.prototype.hasOwnProperty.call(EXCEPTIONS[id] || {}, k);

// ---------- World ----------

test('W1: every city has a country code, a region and real coordinates', () => {
  const bad = J(`CITIES.filter(c=>!/^[A-Z]{2}$/.test(c.cc||'')||!['AM','SA','EU','AS','OC','AF'].includes(c.reg)||!(Math.abs(c.lat)<=90&&Math.abs(c.lon)<=180&&CITY_LL[c.id])||!c.land).map(c=>c.id+' ('+c.name+')')`);
  fail('W1', bad, 'give it cc (ISO 3166-1 alpha-2; territories have their own), reg, land and an entry in CITY_LL');
});

test('W2: every country on the map has at least two consumer networks of its own', () => {
  // "Own": the network names the country in its home markets (cc) and has a PoP there. Consumer networks are the
  // eyeballs, and the Tier 1 and Tier 2 incumbents (Doitsche, Tangerine) that sell to homes and phones there.
  const rows = J(`(()=>{const cs={};for(const c of CITIES)if(!c.off)(cs[c.cc]=cs[c.cc]||[]).push(c.id);
    return Object.keys(cs).sort().map(cc=>[cc,NETS.filter(n=>n.type!=='cdn'&&[].concat(n.cc||[]).includes(cc)&&n.pops.some(p=>CITY[p].cc===cc)).map(n=>n.name)]);})()`);
  const bad = rows.filter(([cc, own]) => own.length < 2 && !ex('W2', cc))
    .map(([cc, own]) => `${country(cc)} (${cc}) has ${own.length} own eyeball network${own.length === 1 ? '' : 's'}${own.length ? ': ' + own.join(', ') : ''}`);
  fail('W2', bad, 'add a real operator of that country (src/game/30-networks/32-homegrown-eyeballs.js) or list it in EXCEPTIONS with a reason');
  const stale = Object.keys(EXCEPTIONS.W2).filter((cc) => (rows.find((r) => r[0] === cc) || [cc, [1, 2]])[1].length >= 2);
  assert.deepEqual(stale, [], 'W2: these exceptions are no longer needed; remove them');
  // a network's home markets are places it really is
  const homeless = J(`NETS.filter(n=>n.cc).flatMap(n=>[].concat(n.cc).filter(cc=>!n.pops.some(p=>CITY[p].cc===cc)).map(cc=>n.name+' has no PoP in '+cc))`);
  fail('W2', homeless, 'a home market (cc) needs a PoP in that country');
});

test('W3: every city can buy transit from someone, or is a documented exception', () => {
  const bad = J(`CITIES.filter(c=>!c.off&&!NETS.some(n=>sellsAt(n,c.id))).map(c=>c.id)`).filter((c) => !ex('W3', c));
  fail('W3', bad, 'give a carrier a PoP there (with a price) or list the city in EXCEPTIONS with a reason');
});

test('W4: cables are consistent: real cities, two distinct ends, a length and unique ids', () => {
  const bad = J(`CABLE_PAIRS.filter(p=>!CITY[p.a]||!CITY[p.b]||p.a===p.b||!(p.km>0)||!CAB[p.cid]).map(p=>p.cid+':'+p.a+'-'+p.b)`);
  fail('W4', bad, 'fix the cable pair in src/game/20-world/60-cables.js');
  const ids = J('CABLES.map(c=>c.id)');
  assert.equal(new Set(ids).size, ids.length, 'W4: cable ids are unique');
  fail('W4', J("CABLES.filter(c=>!c.name||!c.pairs||!c.pairs.length).map(c=>c.id)"), 'every cable has a name and at least one landing pair');
});

test('W5: every island city can be reached: it shares its land, has a cable, or a beach to land one', () => {
  const bad = J(`CITIES.filter(c=>!c.off&&!CITIES.some(o=>o!==c&&!o.off&&(o.land===c.land||o.land2===c.land||c.land2===o.land))&&!landing(c.id)).map(c=>c.id)`);
  fail('W5', bad, 'land a cable there or give it beach:true');
});

test('W6: mainland China is reached only through Hong Kong and Seoul, and has no dark fiber for foreign networks', () => {
  fail('W6', J("CN_GATE.filter(g=>!CITY[g]||cnCity(g)||CITY[g].off)"), 'a gateway is a city on the map outside mainland China');
  fail('W6', J("CN_GATE.filter(g=>!CITIES.some(c=>cnCity(c.id)&&waveRoute(g,c.id,3,true)))"), 'every gateway reaches a Chinese city by some route');
  fail('W6', J("CITIES.filter(c=>!cnCity(c.id)&&!CN_GATE.includes(c.id)&&CITIES.some(x=>cnCity(x.id)&&(cnGateOk(c.id,x.id)||cnGateOk(x.id,c.id)))).map(c=>c.id)"), 'only a gateway links into mainland China');
  fail('W6', J("CITIES.filter(c=>cnCity(c.id)&&CITIES.some(x=>x!==c&&dfAllowed(c.id,x.id))).map(c=>c.id)"), 'no dark fiber to or inside mainland China');
  fail('W6', J("CITIES.filter(c=>cnCity(c.id)&&c.campus&&!cnPark(c)||cnPark(c)&&!c.cn).map(c=>c.id)"), 'the campus towns of mainland China are parks');
});

test('W7: branched cables are a real graph: known ends, BUs at sea, every pair routes and every segment is used', () => {
  const fix = 'fix the segs/bu of the cable in src/game/20-world/60-cables.js';
  fail('W7', J("CABLES.filter(c=>c.bu&&!c.segs).map(c=>c.id)"), 'branching units need segments');
  fail('W7', J("CABLES.filter(c=>c.segs).flatMap(c=>c.segs.flatMap(([a,b],i)=>[a,b].filter(e=>!CITY[e]&&!(c.bu&&c.bu[e])).map(e=>c.id+':'+i+' '+e)))"), `every segment end is a city or a declared BU; ${fix}`);
  fail('W7', J("CABLES.filter(c=>c.segs).flatMap(c=>c.segs.filter(([a,b])=>a===b).map(([a])=>c.id+' '+a))"), `a segment joins two different ends; ${fix}`);
  fail('W7', J("BUS.filter(u=>CITY[u.id]).map(u=>u.cid+':'+u.id)"), 'a BU id must not be a city id');
  fail('W7', J("BUS.filter(u=>CABLE_SEGS.filter(s=>s.cid===u.cid&&(s.a===u.id||s.b===u.id)).length<3).map(u=>u.cid+':'+u.id)"), `a branching unit joins at least three segments (a trunk in, a trunk out and a branch); ${fix}`);
  const wet = J(`(()=>{const big=COAST.filter(p=>ringArea(p)>=40);return BUS.filter(u=>{const x=((u.x%W)+W)%W;return big.some(p=>inPoly(x,u.y,p));}).map(u=>u.cid+':'+u.id);})()`);
  fail('W7', wet, 'a branching unit lies on the seabed: move it out to sea');
  fail('W7', J("CABLES.flatMap(c=>c.pairs.filter(p=>p.length<3).map(([a,b])=>({c,a,b}))).filter(({c,a,b})=>!c.segs||!(CABLE_PAIRS.find(p=>p.cid===c.id&&p.a===a&&p.b===b).segs||[]).length).map(({c,a,b})=>c.id+':'+a+'-'+b)"), `a pair without waypoints must route over the cable's segments; ${fix}`);
  fail('W7', J("CABLE_SEGS.filter(s=>!CABLE_PAIRS.some(p=>p.cid===s.cid&&p.segs&&p.segs.includes(s.i))).map(s=>s.cid+':'+s.i+' '+s.a+'-'+s.b)"), `every segment carries some pair; drop it or add the pair; ${fix}`);
});

test('W10: a land route follows the land: never shorter than the straight line, never across open sea, across borders only along a real corridor, and stitched it costs what the sea does (#527)', () => {
  const fix = 'run node scripts/land-routes.js';
  assert.equal(ev('landFp()'), ev('LAND_FP'), `W10: a city, a landmass or the coastline changed since the land routes were worked out: ${fix}`);
  try { execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'land-routes.js'), '--check'], { encoding: 'utf8', stdio: 'pipe' }); }
  catch (e) { assert.fail(`W10: src/game/20-world/68-land-routes.js is not what scripts/land-routes.js writes: ${fix}`); }
  // Every pair of cities on one landmass: an overland one runs at least the straight line, and not round the sea, except
  // inside one country, where it may run up to twice the straight line (Palermo to Rome by Messina).
  fail('W10', J(`(()=>{const bad=[];for(const A of CITIES)for(const B of CITIES){if(A.id>=B.id||!overland(A,B))continue;const s=kmBetween(A.id,B.id),k=landKm(A.id,B.id);
    if(k<s||(A.cc===B.cc?k>2*s:k>LAND_DETOUR*s&&k-s>LAND_SLACK))bad.push(A.id+'-'+B.id+': '+k+' km for '+s);}return bad;})()`), `landOk() and landKm() disagree; ${fix}`);
  // The sea is in the way: these straight lines are mostly water, so overland they go the long way round or not at all.
  fail('W10', J(`[['bom','sin'],['jed','sin'],['cpt','dkr'],['sjo','yyt'],['pkc','vvo'],['sto','hel'],['rom','tia']].filter(([a,b])=>!isSub(a,b)&&landKm(a,b)<kmBetween(a,b)*1.1).map(p=>p.join('-'))`), `a land route crosses open sea; ${fix}`);
  fail('W10', J(`[['sjo','yyt'],['sto','hel'],['sto','waw']].filter(([a,b])=>!isSub(a,b)).map(p=>p.join('-'))`), 'no overland option where land does not really join two cities');
  // Across borders, land routes follow the corridors carriers really sell (LAND_CORR); elsewhere it is by sea or hop by hop.
  fail('W10', J(`[['del','bkk'],['del','thr'],['bom','sin'],['jed','sin'],['cpt','dkr']].filter(([a,b])=>!isSub(a,b)).map(p=>p.join('-'))`), 'no corridor, no cross-border overland link');
  fail('W10', J(`[['mos','pek'],['cai','jnb'],['mia','mex'],['ist','thr'],['fra','hkg'],['fih','bzv'],['asb','thr'],['del','khi']].filter(([a,b])=>isSub(a,b)).map(p=>p.join('-'))`), 'a real terrestrial corridor is overland');
  // Straits set by hand (LG_JOIN, LG_CUT in scripts/lib/land-grid.js): Sicily's land reaches Rome round by Messina, and
  // no land route crosses Hormuz.
  assert.ok(J("landRaw(CIDX.pmo,CIDX.rom)>0&&landKm('pmo','rom')<2*kmBetween('pmo','rom')"), 'W10: Sicily is joined to Calabria across the Strait of Messina');
  assert.ok(J("!isSub('pmo','rom')"), 'W10: inside one country a route runs round a bay: Palermo to Rome is overland');
  const LG = require('../scripts/lib/land-grid'), cs = J('CITIES.map(C=>({id:C.id,lon:C.lon,lat:C.lat}))');
  const straits = LG.landRoutes(J('COAST_LL'), cs, [['bnd', 'dxb'], ['jib', 'sah'], ['cas', 'mad']]);
  assert.deepEqual([...straits.values()], [0, 0, 0], 'W10: no land route across Hormuz, Bab-el-Mandeb or Gibraltar');
  // Real places at narrow water and lakes the coastline leaves out ([lon, lat]): round the water (at least 1.5 times the
  // straight line), or no land route at all (0).
  const at = { bak: [49.87, 40.41], akt: [51.17, 43.65], ba: [-58.38, -34.6], mvd: [-56.16, -34.9], kla: [32.58, 0.35], mwz: [32.9, -2.52], mke: [-87.9, 43.04], grr: [-85.67, 42.96],
    ikt: [104.3, 52.29], uud: [107.6, 51.83], kwi: [47.98, 29.37], bus: [50.84, 28.97], aqj: [35.0, 29.53], shm: [34.33, 27.92], cph: [12.57, 55.68], mmx: [13.0, 55.6] };
  const pr = [['bak', 'akt', 0], ['ba', 'mvd', 0], ['aqj', 'shm', 0], ['kla', 'mwz', 1.5], ['mke', 'grr', 1.5], ['ikt', 'uud', 1.5], ['kwi', 'bus', 1.5], ['cph', 'mmx', 1]];
  const hv = (p, q) => { const R = Math.PI / 180, h = Math.sin((q[1] - p[1]) * R / 2) ** 2 + Math.cos(p[1] * R) * Math.cos(q[1] * R) * Math.sin((q[0] - p[0]) * R / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const got = LG.landRoutes(J('COAST_LL'), Object.entries(at).map(([id, [lon, lat]]) => ({ id, lon, lat })), pr.map(([a, b]) => [a, b]));
  fail('W10', pr.filter(([a, b, x]) => { const k = got.get(a + '|' + b), s = hv(at[a], at[b]); return x === 0 ? k !== 0 : !(k >= x * s - 1 && (x > 1 || k <= s * 1.05)); }).map(([a, b]) => `${a}-${b}: ${got.get(a + '|' + b)} km`),
    'a strait or lake in scripts/lib/land-grid.js (LG_JOIN, LG_CUT, LG_WATER) no longer does its job');
  assert.equal(J("isSub('dxb','bnd')"), true);
  fail('W10', J(`[['fra','mad'],['nyc','lax'],['cai','jnb']].filter(([a,b])=>isSub(a,b)||landKm(a,b)!==kmBetween(a,b)).map(p=>p.join('-'))`), 'open land runs the straight line');
  // Stitched routes: the land wave costs at least the subsea rate over its length and every cable's wave on the pair.
  const bad = J(`(()=>{const bad=[],via=UI.via;let n=0;try{for(const A of CITIES)for(const B of CITIES){const a=A.id,b=B.id;if(a>=b||!stitched(a,b)||noTalk(a,b))continue;n++;
    UI.via='land';const w=waveRoute(a,b,1,false),g=waveMarket(a,b,true).m;
    for(const t of [0,LT.length-1]){const land=Math.round(waveMo(w.km,false,t)*w.wm),sea=[Math.round(waveMo(w.km,true,t)*g)];
      for(const c of cablesOk(a,b)){UI.via=c.cid;const x=waveRoute(a,b,1,false);sea.push(Math.round(waveMo(x.km,true,t)*x.wm));}
      if(land<Math.max(...sea)-1)bad.push(a+'-'+b+' '+LT[t].n+': '+land+' < '+Math.max(...sea));}}}finally{UI.via=via;}return n>100?bad:['only '+n+' stitched pairs'];})()`);
  fail('W10', bad, 'stitchX() in 12-land-routes.js must price a stitched land route at least like the sea');
  assert.ok(J("stitched('mos','pek')&&stitched('hkg','sin')&&!stitched('fra','mad')&&!stitched('nyc','mex')&&!stitched('per','syd')"), 'W10: stitched across borders outside Europe and North America, and between continents');
});

test('W11: no city is cut off: every city reaches another over land, or has a cable or a beach to land one (#602)', () => {
  const bad = J(`CITIES.filter(c=>!c.off&&!landing(c.id)&&!CITIES.some(o=>o!==c&&!o.off&&overland(c,o))).map(c=>c.id)`);
  fail('W11', bad, 'put its country on a real corridor (LAND_CORR in 12-land-routes.js, then node scripts/land-routes.js), or land a cable there');
  // A neighbour is not enough: Sumatra's cities reached each other and nobody else (#623). Only land and the cables
  // anyone can lease count here, as your own cable comes many levels later.
  const cut = J(`(()=>{const L=CITIES.filter(c=>!c.off),seen=new Set(['fra']),q=['fra'];while(q.length){const a=q.pop();
    for(const c of L)if(!seen.has(c.id)&&!noTalk(a,c.id)&&cnGateOk(a,c.id)&&(overland(CITY[a],c)||cablesFor(a,c.id).length)){seen.add(c.id);q.push(c.id);}}
    return L.filter(c=>!seen.has(c.id)&&(homeOk(c.id)||!c.beach)).map(c=>c.id);})()`);
  fail('W11', cut, 'nothing leads from there to the rest of the world: give its island or its group of cities a cable in 60-cables.js');
});

// ---------- Networks ----------

test('N1: network ids and ASNs are unique, ASNs are valid', () => {
  const ids = J('NETS.map(n=>n.id)'), asns = J('NETS.map(n=>n.asn)');
  fail('N1', ids.filter((x, i) => ids.indexOf(x) !== i), 'network ids must be unique');
  fail('N1', asns.filter((x, i) => asns.indexOf(x) !== i).map(String), 'ASNs must be unique');
  fail('N1', J("NETS.filter(n=>!Number.isInteger(n.asn)||n.asn<1||n.asn>4294967294||n.asn>=64512&&n.asn<=65534).map(n=>n.id)"), 'use the real, public ASN');
});

test('N2: names are puns: no network, cable, exchange, data center, router, optic or cable ship carries a real name', () => {
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
  const real = new Set(REAL_NAMES.map(norm));
  const names = J(`[...NETS.map(n=>['network',n.name]),...CABLES.map(c=>['cable',c.name]),...XIX.map(x=>['exchange',x.name]),
    ...CITIES.flatMap(c=>[['exchange',c.ix],['data center',c.dc],['data center',c.dc2]]),...RG.map(r=>['router',r.n]),...Object.values(OPT).map(o=>['optic',o.n]),...Object.values(SEAT_ROUTES).flat().map(r=>['cable',r[2]]),...SHIPS.map(x=>['cable ship',x.n]),...LAY_SHIPS.map(n=>['cable ship',n]),...Object.values(SHIP_CLUBS).map(c=>['maintenance club',c.n])].filter(x=>x[1])`);
  fail('N2', names.filter(([, n]) => real.has(norm(n))).map(([k, n]) => `${k} “${n}” is a real name`), 'find a pun');
  fail('N2', names.filter(([, n]) => /-ish\b/i.test(n)).map(([k, n]) => `${k} “${n}”`), 'no lazy -ish names: find a real pun, or keep the plain word');
});

test('N3: every network sits in a founding Tier 1’s customer cone, or is a documented island', () => {
  // The founding five (t1Need() of the oldest saves): every save can reach a network in their cones by peering with them.
  const out = J(`NETS.filter(n=>n.type!=='t1'&&n.type!=='cdn'&&!['lvl','ntt','tly','cog','tat'].some(t=>CONE_S[t].has(n.id))).map(n=>n.id)`);
  fail('N3', out.filter((id) => !ex('N3', id)).map((id) => `${id} (${ev(`NET.${id}.name`)})`), 'give it a realistic upstream (up) in a founding Tier 1’s cone, or list it in EXCEPTIONS with a reason');
  fail('N3', Object.keys(EXCEPTIONS.N3).filter((id) => !out.includes(id)), 'these exceptions are no longer needed; remove them');
  fail('N3', J("NETS.filter(n=>(n.up||[]).some(u=>!NET[u]||NET[u].type==='cdn'||u===n.id)).map(n=>n.id)"), 'an upstream is another network that exists and sells transit, never content');
});

test('N4: no upstream cycles', () => {
  const bad = J(`(()=>{const o=[];for(const n of NETS){const seen=new Set(),q=(n.up||[]).slice();while(q.length){const u=q.pop();if(u===n.id){o.push(n.id);break;}if(seen.has(u))continue;seen.add(u);q.push(...((NET[u]||{}).up||[]));}}return o;})()`);
  fail('N4', bad, 'a network cannot buy transit from its own customers');
});

test('N5: traffic shares are sane', () => {
  fail('N5', J("NETS.filter(n=>!(n.share>0&&n.share<0.2)).map(n=>n.id)"), 'every share is positive and below 20%');
  for (const t of ['NSH', 'NSH_CN', 'NSH_RU', 'NSH_KRX']) {
    assert.ok(Math.abs(ev(`Object.values(${t}).reduce((a,b)=>a+b,0)`) - 1) < 1e-9, `N5: ${t} sums to 1`);
    fail('N5', J(`Object.entries(${t}).filter(([k,v])=>!NET[k]||!(v>=0)).map(([k])=>k)`), `${t} only holds real networks, never negative`);
  }
  // the content giants carry the traffic, eyeballs mostly ask for it
  assert.ok(ev("NETS.filter(n=>n.type==='cdn').reduce((a,n)=>a+NSH[n.id],0)") > 0.3, 'N5: content is at least 30% of traffic');
});

test('N6: every network has a type, a peering policy and a translated blurb', () => {
  fail('N6', J(`NETS.filter(n=>!['t1','t2','cdn','eye'].includes(n.type)||!['open','selective','restrictive','paid'].includes(n.pol)||!n.blurb||!n.col).map(n=>n.id)`), 'set type, pol, col and blurb:tr(...)');
  fail('N6', J("NETS.filter(n=>n.pol==='selective'&&!(n.minIx>=1&&n.minPni>=1)).map(n=>n.id)"), 'selective networks state minIx and minPni');
  fail('N6', J("NETS.filter(n=>n.type==='t1'||n.type==='t2'?!(n.price>0):false).map(n=>n.id)"), 'carriers have a transit price');
});

test('N7: presence is real: PoPs are cities, exchange ports only where the network is', () => {
  fail('N7', J("NETS.filter(n=>!n.pops.length||n.pops.some(c=>!CITY[c])||new Set(n.pops).size!==n.pops.length).map(n=>n.id)"), 'PoPs are real, distinct city ids');
  const bad = J(`NETS.filter(n=>Array.isArray(n.ix)).flatMap(n=>n.ix.filter(c=>!XIXM[c]&&(!CITY[c]||!CITY[c].ix||!n.pops.includes(c))).map(c=>n.id+':'+c))`).filter((k) => !ex('N7', k));
  fail('N7', bad, 'an exchange port needs an exchange in that city and a PoP there');
});

test('N8: a POP\'s traffic to the networks that sell to homes goes mostly to those whose users live near it (#48)', () => {
  // Every city keeps its total and content keeps its share: only the split between home networks follows geography.
  const bad = J(`CITIES.filter(c=>{const a=locSh(NSH,c.id);let t=0;for(let j=0;j<NETS.length;j++){t+=a[j];if(!NETS[j].cc&&Math.abs(a[j]-(NSH[NETS[j].id]||0))>1e-12)return true;}return Math.abs(t-1)>1e-9;}).map(c=>c.id)`);
  fail('N8', bad, 'locSh() must keep a city\'s total and every share of a network without home markets');
  // At home a network's share is above its world share, far away below it.
  const far = J(`NETS.filter(n=>n.cc&&NSH[n.id]>0).flatMap(n=>{const cc=[].concat(n.cc),home=CITIES.find(c=>cc.includes(c.cc)),away=CITIES.find(c=>!locNets()[LOC_NIX.get(n.id)].reg.has(c.reg));
    const j=LOC_NIX.get(n.id),out=[];if(home&&!(locSh(NSH,home.id)[j]>NSH[n.id]))out.push(n.id+'@home');if(away&&!(locSh(NSH,away.id)[j]<NSH[n.id]))out.push(n.id+'@away');return out;})`);
  fail('N8', far, 'LOC_HOME > LOC_REG > LOC_FAR, and home markets (cc) are where the users are');
});

// ---------- Modes and rules ----------

test('M1: On-call is the classic game: the default rules, and what old saves load as', () => {
  assert.deepEqual(J("(({preset,mods,...r})=>r)(makeRules('oncall'))"), J("(({mods,...r})=>{for(const k of RULE_LATE)delete r[k];return r;})(RULE_DEF)"), 'M1: On-call is RULE_DEF');
  assert.deepEqual(J("(()=>{const o=S.rules;S.rules=makeRules('oncall');const v=Object.keys(RULE_OK).map(rule);S.rules=o;return v;})()"), J("Object.keys(RULE_OK).map(k=>RULE_DEF[k])"), 'M1: and plays as RULE_DEF');
  assert.equal(ev("(()=>{const o=S.rules;delete S.rules;const p=rulePreset();S.rules=o;return p;})()"), 'oncall', 'M1: no rules means On-call');
  // the seeded On-call games are the rest of the suite (tests/game.test.js, tests/modes-2.test.js); they must stay green
});

test('M2: presets are ordered: Best Effort never harsher than Change Freeze, Change Freeze never harsher than On-call, BGP at 3 a.m. never gentler', () => {
  const P = J('PRESETS'), C = J('CHAOS'), D = J('RULE_DEF'), lead = { quick: 0, real: 1 }, v = (p, k) => P[p][k] !== undefined ? P[p][k] : D[k];
  assert.ok(C[P.soft.chaos].m <= C[P.freeze.chaos].m && C[P.freeze.chaos].m <= C[P.oncall.chaos].m && C[P.oncall.chaos].m <= C[P.bgp.chaos].m, 'M2: chaos');
  assert.ok(lead[P.soft.lead] <= lead[P.freeze.lead] && lead[P.freeze.lead] <= lead[P.oncall.lead] && lead[P.oncall.lead] <= lead[P.bgp.lead], 'M2: lead times');
  assert.ok((!P.soft.market || P.freeze.market) && (!P.freeze.market || P.oncall.market), 'M2: market');
  // The softenings only Best Effort has: every other Normal preset keeps the classic game's.
  for (const k of ['sea', 'confs', 'broke', 'moods', 'pnis']) for (const p of ['freeze', 'oncall', 'bgp']) assert.equal(v(p, k), D[k], `M2: ${p} keeps ${k}`);
  assert.deepEqual(['sea', 'confs', 'broke', 'moods', 'pnis'].map((k) => v('soft', k)), ['timer', false, 'rescue', 'patient', 'instant'], 'M2: Best Effort softens them all');
  assert.ok(P.bgp.market && P.bgp.money === 'normal' && P.bgp.gates === 'ladder', 'M2: BGP keeps every hardship');
  // seeded: the same network for a year under each preset
  const n = {};
  for (const p of ['soft', 'freeze', 'oncall', 'bgp']) {
    const g = load();
    g.ev(`beginGame('Order','fra',${lit({ mode: 'normal', preset: p })});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});__reseed(4242);for(let i=0;i<360;i++)dayTick()`);
    n[p] = g.ev('S.inc.length+S.stats.survived+(S.stats.incidents||0)');
    assert.deepEqual(g.errors, []);
  }
  assert.ok(n.soft <= n.freeze && n.freeze <= n.oncall && n.oncall <= n.bgp, `M2: incidents in a year: soft ${n.soft}, freeze ${n.freeze}, on-call ${n.oncall}, bgp ${n.bgp}`);
});

test('M3: every subsystem that can annoy the player reads a rule', () => {
  // [function, what it must read]
  const reads = [['dayPost', 'chaosMul()'], ['fireEvent', "rule('market')"], ['ddosTick', 'ddosOff()'],
    ['soldOut', "rule('market')"], ['hwMul', "rule('market')"], ['leadDays', "rule('lead')"], ['pniLead', 'leadDays'],
    ['dfBuildDays', 'leadDays'], ['dayPreRun', "rule('clock')"], ['snub', "rule('market')"], ['failureRun', 'shipsOn()'],
    ['upcomingConfs', 'confsOn()'], ['pniLead', 'pniNow()'], ['dayPost', "rule('broke')"], ['dayPost', "rule('moods')"], ['toast', 'ncLevel('], ['ncPreset', 'rulePreset()']];
  fail('M3', reads.filter(([f, r]) => !ev(`typeof ${f}==='function'&&${f}.toString().includes(${lit(r)})`)).map(([f, r]) => `${f}() does not read ${r}`), 'gate it on the ruleset (src/game/40-progress/30-rules.js)');
  // and in play: no chaos and no market means a quiet year
  const g = load();
  g.ev("beginGame('Quiet','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();S.rules=makeRules('oncall',{chaos:'none',market:false});S.cash=1e9;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:1,signed:true});for(let i=0;i<360;i++)dayTick()");
  assert.equal(g.ev('S.inc.length+(S.stats.incidents||0)'), 0, 'M3: nothing breaks without chaos');
  assert.equal(g.ev("hwMul('rt')"), 1, 'M3: no hardware inflation without the market');
  assert.equal(g.ev("CITIES.slice(0,40).some(c=>soldOut('fra',c.id,1))"), false, 'M3: no sold-out routes without the market');
  assert.deepEqual(g.errors, []);
  assert.ok(Object.keys(EXCEPTIONS.M3).every((f) => ev(`typeof ${f}==='function'`)), 'M3: exceptions name real functions');
});

test('M5: Sandbox has no locked feature', () => {
  const g = load();
  g.ev("beginGame('Box','fra',{mode:'sandbox'});if(UI.pendGame)ACT.pitchSkip()");
  assert.equal(g.ev('gatesOpen()'), true, 'M5: gates open');
  assert.equal(g.ev('lvl()'), g.ev('LEVELS.length'), 'M5: every level unlocked');
  assert.equal(g.ev('cabOpen()'), true, 'M5: own subsea cables');
  assert.equal(g.ev("rule('money')"), 'infinite', 'M5: money');
  assert.deepEqual(g.errors, []);
});

test('M6: a charter changes what you set out to do, never what things cost', () => {
  const bad = [];
  const g = load();
  g.ev("beginGame('Charter','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip()");
  if (!g.ev('charterDue()')) bad.push('a new Normal game does not ask for its charter');
  g.ev("ACT.charter({k:'broker'});S.lvl=1");
  const glass = (x) => g.ev(`JSON.stringify({opt:Object.keys(OPT).map(o=>optCost(o)),sys:Object.keys(DF_SYS).map(sysCost),dig:digCost(500),cab:ownCabCost(5000),rt:RG.map((r,i)=>routerCost(i,1))})`);
  const b = JSON.parse(glass());
  g.ev("S.charter='global';S.lvl=LEVELS.length");
  const c = JSON.parse(glass());
  for (const k of Object.keys(b)) if (JSON.stringify(b[k]) !== JSON.stringify(c[k])) bad.push(`a broker at level 1 pays other prices for ${k} than a backbone at the top level`);
  g.ev("S.charter='broker';S.lvl=1");
  if (g.ev('S.te') || (g.ev('ACT.buyTE()'), g.ev('S.te'))) bad.push('a broker skips the levels for something that is not glass (Auto-TE)');
  for (const o of ["{mode:'sandbox'}"]) {
    const h = load();
    h.ev(`beginGame('X','fra',${o});if(UI.pendGame)ACT.pitchSkip()`);
    if (h.ev('charterDue()')) bad.push(`${o} asks for a charter`);
  }
  fail('M6', bad, 'the broker gets glass early, not cheaper; charters belong to Normal games only');
  assert.deepEqual(g.errors, []);
});

// ---------- Content ----------

test('C3: every player-facing string has its English, and none is left over', () => {
  const out = execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'i18n-check.js')], { encoding: 'utf8' });
  assert.match(out, /en\.js: \d+ labels, 0 problems/, 'C3: ' + out);
});

// ---------- Fun and fairness ----------

test('F1: new players get a gentle start: nothing breaks for 45 days, no sold-out routes for 90, no hardware inflation for 180', () => {
  const g = load();
  g.ev("beginGame('New','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip()");
  assert.ok(g.ev('S.nextFail') >= 45 && g.ev('S.nextEvent') >= 40, 'F1: first outage after day 45, first event after day 40');
  // the first events are only good news or harmless (a viral hit, a price change, a grant)
  const opts = JSON.parse(g.ev(`(()=>{let o=null;const f=eval('('+fireEvent.toString().replace('const e=pick(opts);','o=opts.slice();return;')+')');S.day=45;f();return JSON.stringify(o);})()`));
  fail('F1', opts.filter((e) => !['viral', 'price', 'grant'].includes(e)), 'no bad events before day 50');
  assert.equal(g.ev("(()=>{for(let d=0;d<90;d++){S.day=d;if(CITIES.some(c=>soldOut('fra',c.id,1)))return true;}return false;})()"), false, 'F1: nothing sold out in the first 90 days');
  assert.equal(g.ev("(()=>{S.day=180;return hwMul('rt');})()"), 1, 'F1: hardware prices hold for 180 days');
  // customers get 15 days before a bad day costs them mood
  g.ev("S.day=10;S.biz=[{id:'b1',city:'fra',city2:null,reqs:[],name:'X',type:'host',bw:5,rate:100,mood:80,since:5}];compute();dayTick()");
  assert.ok(g.ev("(S.biz[0]||{mood:0}).mood") >= 80, 'F1: no mood loss in a customer’s first 15 days');
  assert.deepEqual(g.errors, []);
});

test('F2: a simple build in a start city makes money within three months on On-call', () => {
  // Reference build: launch broadband, the cheapest 100G transit in town, and a port with a route server where there is an exchange.
  const bad = [];
  for (const city of ['fra', 'nyc', 'sin', 'jnb']) {
    const g = load();
    g.ev(`beginGame('Ref','${city}',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip()`);
    g.ev(`(()=>{const c='${city}',n=NETS.filter(n=>sellsAt(n,c)).sort((a,b)=>a.price*netMult(a,c)-b.price*netMult(b,c))[0];
      ACT.launchBB({city:c});ACT.buyTransit({city:c,net:n.id,tier:1});if(ixName(c)){ACT.buyIx({city:c,tier:1,signed:true});ACT.rs({city:c});}})()`);
    let month = 0;
    for (let m = 1; m <= 3 && !month; m++) { g.ev('for(let i=0;i<30;i++)dayTick()'); if (g.ev('R.revMo-R.costMo') > 0) month = m; }
    if (!month || g.ev('S.lost')) bad.push(`${city}: still losing money after 3 months (${Math.round(g.ev('R.revMo-R.costMo'))}/mo)`);
    assert.deepEqual(g.errors, []);
  }
  fail('F2', bad, 'a balance change made the start too hard; fix the balance, or argue for a new N in the gameplay-rules skill');
});

test('F3: a specialist path only brings customers you can already serve', () => {
  const g = load();
  g.ev("ACT.start({});S.cash=1e9;S.lvl=1;for(const c of ['nyc','chi','ash'])S.pops[c]=S.pops[c]||{day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0}");
  g.ev("S.links.push({id:'w',a:'nyc',b:'chi',kind:'wave',tier:2,km:kmBetween('nyc','chi'),cut:0,mo:0},{id:'d',a:'chi',b:'ash',kind:'df',own:true,sys:'roadm',ch:['zr4','zr4','zr4','zr4'],km:kmBetween('chi','ash'),sub:false,cable:null,mo:0,trench:'d',cut:0,day:0,ready:0,spares:false},{id:'e',a:'nyc',b:'ash',kind:'df',own:true,sys:'roadm',ch:['zr4'],km:kmBetween('nyc','ash'),sub:false,cable:null,mo:0,trench:'e',cut:0,day:0,ready:0,spares:false});compute()");
  const Jg = (x) => JSON.parse(g.ev(`JSON.stringify(${x})`));
  const sp = Jg('spots()');
  assert.ok(sp.length > 0, 'F3: the reference network is spotted');
  const bad = [];
  for (const s of sp) {
    const T = Jg(`BIZ_T.${s.t}`);
    if (!(T.lv > 1)) bad.push(`${s.t} needs no spotting at level 1`);
    if (![s.a, s.b].filter(Boolean).every((c) => g.ev(`!!S.pops['${c}']`))) bad.push(`${s.t} names a city without a POP`);
    if (s.k === 'lat' && !(g.ev(`bestLat('${s.a}','${s.b}')<=latMaxOf('${s.a}','${s.b}')`))) bad.push(`${s.t} ${s.a}–${s.b} is too slow`);
    if (s.k === 'df' && !(s.n >= T.opts[0] * 0.75)) bad.push(`${s.t} ${s.a}–${s.b} asks for far more than the fiber carries`);
  }
  fail('F3', bad, 'spots0() must only name what the network can serve, or nearly');
  assert.deepEqual(g.errors, []);
});

test('F4: the chaos monkey only visits On-call and BGP at 3 a.m., late, for 120 to 240 days, instead of the ordinary failures', () => {
  for (const preset of ['freeze', 'oncall', 'bgp']) {
    const g = load();
    g.ev(`beginGame('Monkey','fra',{mode:'normal',preset:'${preset}'});if(UI.pendGame)ACT.pitchSkip()`);
    g.ev("S.cash=1e9;S.lvl=4;for(const c of ['ams','lon','par'])ACT.buildPop({city:c});for(const [a,b] of [['fra','ams'],['ams','lon'],['lon','par'],['par','fra']]){UI.pending={a,b};ACT.buildLink({tier:1});}closeModal()");
    g.ev('for(let i=0;i<2;i++)dayTick()');
    if (preset === 'freeze') { assert.equal(g.ev('mkElig()'), false, 'F4: never in Change Freeze'); continue; }
    assert.ok(g.ev('S.monkey.next') >= 180, 'F4: not before day 180');
    g.ev('S.monkey.next=S.day;dayTick();S.nextFail=S.day');
    const len = g.ev('S.monkey.until-S.monkey.start');
    assert.ok(len >= 120 && len <= 240, `F4: a visit of ${len} days`);
    g.ev('for(let i=0;i<40;i++)dayTick()');
    assert.ok(g.ev('S.nextFail') <= g.ev('S.day'), 'F4: no ordinary failure fired during the visit');
    assert.ok(g.ev("S.inc.filter(i=>['cut','crash','power','site','transit','ixloop'].includes(i.type)).every(i=>i.until-i.start<=(rule('chaos')==='spicy'?11:7))"), 'F4: hits heal within a week (spicy stretches by half)');
    assert.deepEqual(g.errors, []);
  }
  const g = load();
  g.ev("beginGame('Monkey','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();S.mode='sandbox'");
  assert.equal(g.ev('mkElig()'), false, 'F4: never in Sandbox');
});

test('F5: rented capacity never outgrows the route\'s market (#203)', () => {
  const g = load();
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=4;S.biz=[];S.offers=[];for(const c of ['jed','gdx'])ACT.buildPop({city:c})");
  g.ev("S.links.push({id:'f',a:'jed',b:'gdx',kind:'df',own:true,sys:'roadm',ch:[],km:9089,ready:0,day:0,cut:0,mo:1,trench:'own:f',pairs:1});compute();__reseed(5);ACT.listFiber({id:'f',w:120,p:1})");
  g.ev('for(let d=0;d<1500;d++){S.day++;brTick();if(d%7===0)spawnOffer();}for(const o of S.offers.filter(o=>o.link===\'f\'))ACT.accept({id:o.id})');
  // The market moves and grows (37-fiber-market.js): never more than the route wants at its hottest, today.
  const most = g.ev("Math.max(brMarket('jed','gdx'),Math.round(brMarket('jed','gdx')*0.5*CM_HMAX*Math.pow(cmGrowth(S.day),0.7)))");
  assert.ok(g.ev("brSold('jed','gdx')") <= most, `F5: no more than the route wants (${g.ev("brSold('jed','gdx')")} of ${most})`);
  assert.ok(g.ev("brSold('jed','gdx')") <= 3, 'a road to nowhere still sells only a little');
  assert.deepEqual(g.errors, []);
});

test('F6: an alien wave is priced against its fiber, and a full route earns a few times its lease (#203)', () => {
  const g = load();
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.biz=[];S.offers=[]");
  for (const [a, b] of [['lon', 'par'], ['lon', 'nyc'], ['fra', 'sin'], ['nyc', 'sjc'], ['jed', 'gdx']]) {
    const r = JSON.parse(g.ev(`(()=>{const l={id:'f6${a}${b}',a:'${a}',b:'${b}',kind:'df',own:true,sys:'cl',ch:[],km:Math.round(kmBetween('${a}','${b}')),ready:0,day:0,cut:0,mo:1,pairs:2};S.links.push(l);
      const F=dfLeaseMo(l.km)+ampCount(l.km)*AMP_MO,M=brMarket(l.a,l.b),rs=[];
      for(let i=0;i<M;i++){const r=wwRate(l,1);rs.push(r);S.biz.push({id:uid(),type:'wwave',link:l.id,slots:1,rate:r,city:l.a,city2:l.b,name:'n'+i,bw:1,mood:80,since:0,reqs:[]});}
      return JSON.stringify({F,rs});})()`));
    assert.ok(r.rs[0] <= 0.3 * r.F + 1, `F6: ${a}-${b} first wave ${r.rs[0]} vs fiber ${r.F}`);
    for (let i = 1; i < r.rs.length; i++) assert.ok(r.rs[i] <= r.rs[i - 1], `F6: ${a}-${b} never dearer than the one before`);
    const full = r.rs.reduce((x, y) => x + y, 0);
    assert.ok(full < 8 * r.F, `F6: ${a}-${b} full route ${(full / r.F).toFixed(1)}× its lease`);
  }
  assert.deepEqual(g.errors, []);
});

test('F7: extra crews cut a build on land to half its planned time at most (#203)', () => {
  const g = load();
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e11;S.lvl=4;for(const c of ['fra','mad'])if(!S.pops[c])ACT.buildPop({city:c})");
  const km = Math.round(g.ev("kmBetween('fra','mad')")), days = g.ev(`dfBuildDays(${km})`), d0 = g.ev('S.day');
  g.ev(`S.links.push({id:'f7',a:'fra',b:'mad',kind:'df',own:true,sys:'roadm',ch:[],km:${km},ready:S.day+${days},day:S.day,cut:0,mo:1,trench:'own:f7',pairs:1});ACT.crews({id:'f7',all:1});for(let i=0;i<50;i++)ACT.crews({id:'f7'})`);
  assert.ok(g.ev("S.links.find(l=>l.id==='f7').ready") - d0 >= days / 2, 'F7: never under half the planned build');
  assert.deepEqual(g.errors, []);
});

test('F8: a managed wave costs your own capacity, rides one optic, and is priced against its fiber', () => {
  const g = load();
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.biz=[];S.offers=[];for(const c of ['fra','ams'])if(!S.pops[c])ACT.buildPop({city:c})");
  g.ev("S.links.push({id:'f',a:'fra',b:'ams',kind:'df',own:true,sys:'cl',ch:['zr4','zr4'],km:400,ready:0,day:0,cut:0,mo:1,trench:'own:f',pairs:1});compute()");
  const r = "cmRoutes().get('ams|fra')";
  for (const [p, land, sea] of [['w400', 2.7, 3.8], ['w800', 4.6, 6.6], ['w1600', 7.8, 11]]) {
    assert.ok(Math.abs(g.ev(`cmList(${r},'${p}')/cmList(${r},'w100')`) - land) < 1e-9, `F8: ${p} on land`);
    assert.ok(Math.abs(g.ev(`(()=>{const x={...${r},sub:true};return cmList(x,'${p}')/cmList(x,'w100')})()`) - sea) < 1e-9, `F8: ${p} on subsea`);
  }
  for (let i = 1; i < 4; i++) assert.ok(g.ev(`cmList(${r},CM_W[${i}])/CM_G[CM_W[${i}]]<cmList(${r},CM_W[${i - 1}])/CM_G[CM_W[${i - 1}]]`), 'F8: cheaper per bit');
  assert.ok(Math.abs(g.ev(`cmList(${r},'spec')/(dfLeaseMo(400)+ampCount(400)*AMP_MO)`) - 0.3) < 1e-9, 'F8: spectrum lists at 30%');
  for (let d = 0; d < 720; d += 9) { const x = g.ev(`cmIdx(${r},'spec',0,0,${d})`); assert.ok(x >= 0.7 - 1e-9 && x <= 1.35 + 1e-9, `F8: heat moves a price by ${x}`); }
  assert.equal(g.ev("cmSpare(S.links[S.links.length-1],'w800',0)"), 0, 'F8: no 800G wave on 400G optics');
  g.ev("cmSell(S.links[S.links.length-1],'w400',1,100,0);compute()");
  assert.equal(g.ev("dfLit(S.links[S.links.length-1])-dfCap(S.links[S.links.length-1])"), 400, 'F8: it comes out of your own capacity');
  g.ev("S.links[S.links.length-1].ch=[]");
  assert.equal(g.ev("fiberOk(S.biz.find(b=>b.type==='mwave'))"), false, 'F8: unlit, its customer is down');
  assert.deepEqual(g.errors, []);
});

test('F9: a latency contract is late, capped, achievable, paid for its latency and credited when over it (#137)', () => {
  const T = J('BIZ_T.lowlat');
  assert.ok(T.lv >= 7, `F9: from customer level 7, not ${T.lv}`);
  assert.ok(T.l2 && T.lat && T.sla, 'F9: a circuit with a latency limit and an SLA');
  assert.ok(Math.min(...T.opts) >= 1600 && Math.max(...T.opts) <= T.max && T.max <= 3200, 'F9: 1.6T and up, never past 3.2T');
  assert.equal(ev("(()=>{const x={type:'lowlat',bw:BIZ_T.lowlat.max};return clGrow(x)||x.bw!==BIZ_T.lowlat.max;})()"), false, 'F9: never grows past its most');
  // Per Gbps on the same route, the bare contract beats any other big circuit with every extra it can ask for.
  const best = ev("Math.max(...['hyper','ai','aiwan'].map(t=>BIZ_T[t].km))*(1+REQS.diverse.bonus+REQS.metro.bonus+REQS.sharks.bonus+REQS.gen.bonus)");
  assert.ok(T.km > best, `F9: ${T.km} per km-unit against the best other big circuit's ${best}`);
  const g = load();
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=BIZ_T.lowlat.lv-1;S.biz=[];S.offers=[];for(const c of ['nyc','chi','lon','fra','tok','sin'])if(!S.pops[c])ACT.buildPop({city:c});compute()");
  const spawn = (n) => g.ev(`(()=>{const out=[];for(let i=0;i<${n};i++){S.offers=[];spawnOffer();out.push(...S.offers.filter(o=>o.type==='lowlat'));}S.offers=[];return JSON.stringify(out);})()`);
  assert.deepEqual(JSON.parse(spawn(400)), [], 'F9: none below its level');
  g.ev('S.lvl=BIZ_T.lowlat.lv');
  const os = JSON.parse(spawn(400));
  assert.ok(os.length > 0, 'F9: offered at its level');
  for (const o of os) assert.ok(g.ev(`Math.min(latFloor('${o.city}','${o.city2}'),bestLat('${o.city}','${o.city2}'))<=${o.latMax}`), `F9: ${o.city}–${o.city2} in ${o.latMax} ms can be built`);
  g.ev("S.biz.push({id:'x',type:'lowlat',name:'X',city:'nyc',city2:'chi',bw:1600,rate:100,reqs:['lat'],latMax:0.1,mood:100,since:S.day-30});compute()");
  const cash = g.ev('S.cash');
  assert.equal(g.ev("lcBreach(S.biz.find(b=>b.id==='x'),S.day)"), g.ev('LC_MOOD'), 'F9: over its limit, it loses patience');
  assert.equal(Math.round(cash - g.ev('S.cash')), g.ev('Math.round(1600*100/monLen(S.day))'), "F9: and a day's fee comes back as a credit");
  assert.deepEqual(g.errors, []);
});

// D1–D4: DDoS as networks see it (#242). tests/ddos.test.js plays each one in detail.
const ddFra = (ev) => ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=40;ACT.buyTransit({city:'fra',net:'cog',tier:1});S.pops.fra.rgen=RG.findIndex(r=>r.fsN===8);S.biz.push({id:'g',type:'game',name:'G',city:'fra',bw:10,rate:1,mood:80,since:0,reqs:[]},{id:'d',type:'dia',name:'D',city:'fra',bw:5,rate:1,mood:80,since:0,reqs:[]});compute()");
const ddHit = (ev, g) => ev(`S.ev.ddos={id:'x',city:'fra',tgt:'g',vec:'dns',gbps:${g},start:S.day,until:S.day+2,bh:false};compute()`);
test('F10: growth goes sideways, plus one paid way up (#61, #323)', () => {
  // A PNI bundles eight members per router at its POP, up to 32; every other LAG stays at eight.
  assert.equal(ev('LAG_MAX'), 8, 'F10: transit, exchange and fabric LAGs hold eight members');
  const lim = J("[1,2,3,4,5,16].map(r=>{const o=S.pops.fra;S.pops.fra={routers:r};const m=pniLagMax('fra');if(o)S.pops.fra=o;else delete S.pops.fra;return m;})");
  assert.deepEqual(lim, [8, 16, 24, 32, 32, 32], 'F10: a PNI grows by eight members per router, up to 32');
  assert.equal(ev("(()=>{const o=S.pops.fra;S.pops.fra={routers:16,site2:true};const m=pniLagMax('fra');if(o)S.pops.fra=o;else delete S.pops.fra;return m;})()"), 64, 'F10: a second site takes a second bundle');
  assert.ok(ev('RMAX===16&&SITE_MAX===4&&SITE_COST.every((v,i)=>!i||v>SITE_COST[i-1])&&SITE_MO.every((v,i)=>!i||v>SITE_MO[i-1])'), 'F10: four buildings of 16 routers at most, each dearer than the one before');
  // Giant AI circuits land at campuses spread over many metros, no city more than two.
  const per = J("MEGA.reduce((m,x)=>(m[x.c]=(m[x.c]||0)+1,m),{})");
  assert.ok(Object.keys(per).length >= 30, `F10: campuses in at least 30 metros (${Object.keys(per).length})`);
  fail('F10', Object.entries(per).filter(([, n]) => n > 2).map(([c]) => c), 'no metro holds more than two campuses');
  fail('F10', J("MEGA.filter(m=>!CITY[m.c]).map(m=>m.c)"), 'campuses sit in real cities');
});

test('F15: levels 14 to 16 ask for quality, not size, with limits a leased network can meet', () => {
  const { ev, errors } = load();
  assert.equal(ev('LV_REQ.slice(14).every(q=>q.pk===LV_REQ[13].pk&&q.pops===LV_REQ[13].pops&&q.ql)&&LV_REQ[13].ql==="metro"'), true, 'F15: no more traffic or POPs than level 13');
  assert.equal(ev('LV_REQ[12].pk===LV_REQ[13].pk&&LV_REQ[12].pk===QL_G0'), true, 'F15: the marks of level 13');
  assert.equal(ev('LEVELS.slice(13).every(L=>!L.era||L.era===1)'), true, 'F15: no new traffic era');
  // Leased waves alone are enough: over land they are within the limit, and two 400G hold the room on every ocean cable.
  assert.ok(ev("linkLat({kind:'wave',km:5000,sub:false,a:'fra',b:'mad'})/(5000*1.1/200)<QL_LAT"), 'F15: leased land waves are fast enough');
  assert.ok(ev("CABLE_PAIRS.every(c=>!subWaveWhy(2,c.km,true))&&LT[2].g*2>=QL_G"), 'F15: at most two waves on an ocean cable');
  // Wherever your best POPs are, the target is one you can build: no path through mainland China or a retired city (Seoul,
  // Taipei and Hanoi once had one), every hop of it leased.
  const worst = () => ev(`beginGame('Ref','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();latFloor('fra','fra');(()=>{
    const n=CITIES.length,G=qlLand(),adj=CITIES.map(()=>[]),open=CITIES.map(c=>!qlShut(c)),big=new Set(['icn','tpe','han','bkk']);
    for(const r of QL_REG)CITIES.filter((c,i)=>open[i]&&c.reg===r).sort((a,b)=>b.P-a.P).slice(0,4).forEach(c=>big.add(c.id));
    for(let u=0;u<n;u++)for(let e=G.off[u];e<G.off[u+1];e++)if(open[u]&&open[G.nb[e]])adj[u].push([G.nb[e],G.km[e]*1.3/200+0.05]);
    for(const c of CABLE_PAIRS){const a=CIDX[c.a],b=CIDX[c.b];if(!open[a]||!open[b]||noTalk(c.a,c.b))continue;const w=c.km*(CAB[c.cid].lat||1)/200+0.05;adj[a].push([b,w]);adj[b].push([a,w]);}
    let q=0;for(const a of big){const D=new Array(n).fill(Infinity),done=new Set();D[CIDX[a]]=0;
      for(;;){let u=-1;for(let i=0;i<n;i++)if(!done.has(i)&&D[i]<Infinity&&(u<0||D[i]<D[u]))u=i;if(u<0)break;done.add(u);for(const [v,w] of adj[u])D[v]=Math.min(D[v],D[u]+w);}
      for(const b of big)if(CITY[a].reg!==CITY[b].reg&&isFinite(qlFloor(a,b)))q=Math.max(q,D[CIDX[b]]/qlFloor(a,b)/qlLat());}
    return q;})()`);
  assert.ok(worst() <= 1, 'F15: a level 15 target nobody can build');
  assert.deepEqual(errors, []);
});

test('F16: levels 17 to 32 ask one test each, every target is one the map can meet, and none is met on arrival', () => {
  const { ev, errors } = load();
  assert.equal(ev('LV_REQ.slice(16).map(q=>q.ql).join()'), ev('QX_KINDS.join()'), 'F16: one test a level, in order');
  assert.equal(ev('LEVELS.length===LV_REQ.length&&LEVELS.slice(16).every(L=>L.n&&L.q&&L.req&&L.unlock)'), true);
  ev("beginGame('Ref','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();closeModal()");
  assert.ok(ev('new Set(qxOpen().filter(c=>CITY_LL[c.id]).map(c=>qxZone(c.id))).size') >= ev('QX_TZ'), 'F16: every time zone has a city you may open a POP in');
  assert.equal(ev('qxBig().length'), ev('QX_BIG'), 'F16: the biggest cities');
  // compute() sends 85% of a cache network's traffic toward its caches; the rest is live and personal.
  assert.ok(ev('QX_CACHE') < 0.85, 'F16: caches can serve the share asked for');
  // Right-sized routers: each POP of the big fixture on the model and count that draws least for its load, at 80%.
  ev(`S=migrate(JSON.parse(${lit(fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8'))}));UI.started=true;closeModal();compute()`);
  const ideal = ev(`(()=>{let kw=0;for(const c in S.pops){const L=R.nodeLoad[c]||0,p=S.pops[c],f=R.nodeCap[c]/(RG[p.rgen||0].cap*(p.routers||1));let b=Infinity;
    for(const m of RG){if(m.lvl>13)continue;const n=Math.max(1,Math.ceil(L/(m.cap*f*0.8))),u=L/(m.cap*f*n);b=Math.min(b,qxKw(m)*n*(QX_IDLE_P+(1-QX_IDLE_P)*u));}kw+=b;}return kw*1000/R.served;})()`);
  assert.ok(ideal < ev('QX_W') * 0.75, `F16: right-sized routers draw ${ideal.toFixed(2)} W per Gbps`);
  // A network grown for size passes none of them as it arrives (quality-climb.slow.test.js climbs them all).
  ev("S.rules.chaos='none';qxMorning(S.day)");
  for (let i = 16; i < 32; i++) assert.equal(ev(`S.lvl=${i};qxMorning(S.day);qlOk(${i})`), false, `F16: level ${i + 1} met on arrival`);
  assert.deepEqual(errors, []);
});

test('D1: attack sizes come from the world, never from your network', () => {
  const g = load();
  ddFra(g.ev);
  g.ev('S.day=400');
  const draw = () => g.ev("__reseed(8);JSON.stringify(Array.from({length:500},()=>ddosSize({tgt:'d'})))");
  const a = draw();
  g.ev('S.pops.fra.bb.d*=10;compute()');
  assert.equal(draw(), a, 'D1: ten times the subscribers, the same attacks');
  assert.ok(Math.max(...JSON.parse(a)) <= g.ev('DD_REC'), 'D1: never past the record');
  g.ev('S.day=10');
  assert.ok(Math.max(...JSON.parse(g.ev("__reseed(8);JSON.stringify(Array.from({length:500},()=>ddosSize({tgt:'d'})))"))) <= 2 * g.ev('ddMaxPort()'), 'D1: early floods stay within twice your biggest port');
  assert.deepEqual(g.errors, []);
});
test('D2: a full port slows everyone on it', () => {
  const g = load();
  ddFra(g.ev);
  ddHit(g.ev, 200);
  assert.equal(g.ev('R.ddos[0].full'), 1, 'D2: the port is full');
  assert.ok(g.ev("bizSf(S.biz.find(b=>b.id==='d'),linkIds())") < 0.9, 'D2: the bystander loses traffic');
  assert.deepEqual(g.errors, []);
});
test('D3: only upstream tools and scrubbing keep a flood off your ports; Flowspec works behind them, within its budget', () => {
  const g = load();
  ddFra(g.ev);
  ddHit(g.ev, 200);
  assert.ok(g.ev('R.ddos[0].fs') > 0 && g.ev('R.ddos[0].full') === 1, 'D3: Flowspec drops what got in, the port stays full');
  assert.deepEqual(JSON.parse(g.ev('JSON.stringify(R.fsUse.fra)')), { used: 1, cap: 8 }, 'D3: one rule of the router\'s own eight');
  g.ev("S.transit[0].clean=true;compute()");
  assert.equal(g.ev('R.ddos[0].full'), 0, 'D3: a clean pipe scrubs upstream');
  g.ev("S.transit[0].clean=false;S.scrubs=[{city:'fra',tier:1}];S.scrubMode='always';compute()");
  assert.equal(g.ev('R.ddos[0].full'), 0, 'D3: an engaged center pulls it off the ports');
  assert.deepEqual(g.errors, []);
});
test('D4: RTBH costs only the target', () => {
  const g = load();
  ddFra(g.ev);
  ddHit(g.ev, 200);
  g.ev("ACT.rtbh({id:'x'})");
  assert.equal(g.ev("bizSf(S.biz.find(b=>b.id==='g'),linkIds())"), 0, 'D4: the target is dark');
  assert.ok(g.ev("bizSf(S.biz.find(b=>b.id==='d'),linkIds())") >= 0.97, 'D4: everyone else is saved');
  g.ev('S.ev.ddos.until=S.day;dayTick()');
  assert.equal(g.ev('S.stats.ddosSac'), 1, 'D4: sacrificed, not held');
  assert.equal(g.ev('S.stats.ddosOk||0'), 0);
  assert.deepEqual(g.errors, []);
});

test('no page errors while checking the rules', () => {
  assert.deepEqual(errors, []);
});
