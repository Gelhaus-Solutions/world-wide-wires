// The optical grid (Real optics): ROADMs at POPs, optical sites and express
// waves, one optic over several fibers with router ports only at its two ends.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Glass','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e12;S.lvl=LEVELS.length;S.inc=[];for(const g of GOALS)S.done[g.id]=0;for(const c of ['muc','vie','ams'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();for(const c in S.pops){S.pops[c].routers=4;S.pops[c].rgen=mainRG(4);}`);
// Your own ROADMaster fiber a–b, built and in service; lit with n 400ZR+ when asked (so it routes on its own).
const fib = (ev, a, b, n = 0) => ev(`(()=>{UI.lmode='df';UI.dfSrc='build';UI.dfSys='roadm';UI.pending={a:'${a}',b:'${b}'};const k=S.links.length;ACT.orderDf({});const l=S.links[k];l.ready=S.day;for(let i=0;i<${n};i++)ACT.addCh({id:l.id,o:'zr4'});return l.id;})()`);
// The planner from a to b with optic o: light path i.
const express = (ev, a, b, o, i = 0) => ev(`ACT.lpPlan({a:'${a}'});ACT.lpTo({v:'${b}'});ACT.lpOpt({v:'${o}'});ACT.lpBuild({i:${i}});S.lps.length?S.lps.at(-1).id:null`);
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

// Your own subsea cable lis–nyc, as a W9-style route of one segment (upgrades: 0 = in service).
const sea = (ev, km, up) => ev(`(()=>{for(const c of ['lis','nyc'])if(!S.pops[c]){ACT.buildPop({city:c});closeModal();S.pops[c].routers=8;S.pops[c].rgen=13;}
  S.links.push({id:'sea',a:'lis',b:'nyc',kind:'df',own:true,sub:true,seaDesign:'standard',sys:'cl',ch:[],km:${km},cable:null,ready:0,day:0,cut:0,mo:1,trench:'own:sea',pairs:1${up ? ',subterminal:0' : ''}});return 'sea';})()`);

test('an express wave reaches by each span\'s own line system: Raman helps on its spans, Triple Band hurts only on its', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const two = (y1, km1, y2, km2) => ev(`(()=>{S.links=S.links.filter(l=>l.id!=='s1'&&l.id!=='s2');
    S.links.push({id:'s1',a:'fra',b:'muc',kind:'df',own:true,sys:'${y1}',sysP:['${y1}'],ch:[],km:${km1},sub:false,cable:null,ready:0,day:0,cut:0,mo:1,trench:'own:s1',pairs:1},
      {id:'s2',a:'muc',b:'vie',kind:'df',own:true,sys:'${y2}',sysP:['${y2}'],ch:[],km:${km2},sub:false,cable:null,ready:0,day:0,cut:0,mo:1,trench:'own:s2',pairs:1});
    return lpRateOf('tp16',S.links.slice(-2),['fra','muc','vie'],[]);})()`);
  // 3,300 km is past the 1.2T reach on ROADMasters; a Raman Noodle on the 2,500 km span brings it within.
  assert.equal(two('roadm', 2500, 'roadm', 800), 800);
  assert.equal(two('raman', 2500, 'roadm', 800), 1200);
  // Triple Band on a 100 km span costs 10% of that span's reach only, not of the whole path.
  assert.equal(two('roadm', 2650, 'scl', 100), 1200);
  assert.equal(two('roadm', 2650, 'scl', 1000), 800);
  assert.deepEqual(errors, []);
});
