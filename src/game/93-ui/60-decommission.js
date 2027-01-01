/* Decommissioning POPs. Customers that touch a decommissioned city, or ride a removed link, are let go
   with an early-termination penalty of three months of their contract; suppliers whose services there are still in
   their term charge theirs (sup, 37-supplier-terms.js). */
const DECOM_MONTHS=3;
function decomImpact(cities){const set=new Set(cities),links=S.links.filter(l=>set.has(l.a)||set.has(l.b)),lids=new Set(links.map(l=>l.id));
  const biz=S.biz.filter(b=>bCities(b).some(c=>set.has(c))||(b.link&&lids.has(b.link)));
  const pen=b=>Math.max(2000,Math.round(b.fee?b.fee*0.5:b.bw*b.rate*DECOM_MONTHS));
  // Rented spectrum's own break fee too, with Fine Print only: the classic game hands it back with the POP.
  let sup=0;for(const l of links)if(l.kind!=='spec')sup+=etfL(l);sup+=etfTs(S.transit.filter(t=>set.has(t.city)));for(const x of S.pni)if(set.has(x.city))sup+=etfP(x);for(const x of S.nni||[])if(set.has(x.city))sup+=etfN(x);
  const cust=biz.reduce((a,b)=>a+pen(b),0);
  return {links,biz,pen,sup,cust,fee:cust+sup,eye:cities.reduce((a,c)=>a+(R.cityEye[c]||0),0)};}
function decomModal(){const sel=[...(UI.decom||[])],im=decomImpact(sel),all=Object.keys(S.pops),left=all.length-sel.length;
  const rows=all.map(c=>`<label class="row" style="cursor:pointer"><input type="checkbox" data-act="decomToggle" data-args='${esc(JSON.stringify({city:c}))}' ${sel.includes(c)?'checked':''} ><div class="grow"><div class="nm">${esc(CITY[c].name)}${c===S.home?` <span class="tag st">${tr('common.home')}</span>`:''}</div><div class="meta">${`${trn('decommission.n_link',S.links.filter(l=>l.a===c||l.b===c).length)} · ${trn('decommission.n_customer',S.biz.filter(b=>bCities(b).includes(c)).length)}`}</div></div></label>`).join('');
  openModal(`<div style="display:flex;align-items:center"><h2 style="font-size:24px">${tr('common.decommission_pops')}</h2><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>
  <p class="lead" style="margin-top:6px">${tr('decommission.pick_the_pops_to_shut_down')}</p>${rows}
  ${sel.length?`<div class="kv"><span>${tr('common.links_removed')}</span><b>${im.links.length}</b></div>${`<div class="kv"><span>${tr('decommission.eyeballs_you_stop_serving')}</span><b>${fmtG(im.eye)}</b></div>`}<div class="kv"><span>${trn('decommission.n_customer_let_go',im.biz.length)}</span><b style="color:var(--bad)">${fmt$(im.cust)}</b></div>${im.biz.length?`<p class="meta">${im.biz.map(b=>esc(b.name)+' '+fmt$(im.pen(b))).join(' · ')}</p>`:''}${im.sup?`<div class="kv"><span>${tr('terms.supplier_fees')}</span><b style="color:var(--bad)">${fmt$(im.sup)}</b></div>`:''}`:''}
  ${left<1?`<p class="why">${tr('decommission.keep_at_least_one_pop')}</p>`:''}
  <div class="btns" style="margin-top:10px">${btn(sel.length?trn('decommission.decommission_n_pop_pay_fee',sel.length,{fee:fmt$(im.fee)}):tr('decommission.pick_a_pop'),'decomGo',{},'red',!sel.length||left<1)}${btn(tr('common.keep_them'),'closeModal',{},'ghost')}</div>`);}
function decommission(cities){const set=new Set(cities),im=decomImpact(cities),lids=new Set(im.links.map(l=>l.id)),bids=new Set(im.biz.map(b=>b.id));
  const back=chBack(im.links),off=sysBrOff(lids);S.links=S.links.filter(l=>!lids.has(l.id));trHand(im.links);prunePairMet();for(const o of off){sysBrDrop(o.s);S.cash+=o.back;}sysPrune();S.biz=S.biz.filter(b=>!bids.has(b.id));S.offers=S.offers.filter(o=>!bCities(o).some(c=>set.has(c)));
  S.transit=S.transit.filter(t=>!set.has(t.city));S.pni=S.pni.filter(x=>!set.has(x.city));S.caches=S.caches.filter(x=>!set.has(x.city));S.nni=(S.nni||[]).filter(x=>!set.has(x.city));
  for(const c of cities){for(const x of ixIdsIn(c)){delete S.ixp[x];delete S.rs[x];if(S.ixn)delete S.ixn[x];if(S.ixSite)delete S.ixSite[x];for(const k in S.peers)if(k.endsWith('@'+x))delete S.peers[k];}delete S.myIx[c];delete S.myIx[c+RIVIX];S.scrubs=S.scrubs.filter(x=>x.city!==c);if(S.ops)delete S.ops.skip[c];delete S.pops[c];}
  const rem=remoteCities();for(const x in S.ixp){const c=ixCity(x);if(!S.pops[c]&&!rem.includes(c)){delete S.ixp[x];delete S.rs[x];for(const k in S.peers)if(k.endsWith('@'+x))delete S.peers[k];}}
  if(set.has(S.home))S.home=Object.keys(S.pops)[0];
  purgeInc();S.cash-=im.fee;S.stats.decom=(S.stats.decom||0)+cities.length;
  answer(trn('decommission.n_pop_decommissioned_fee_in_early',cities.length,{fee:fmt$(im.cust),m:im.biz.length})+(im.sup?'<br>'+tr('terms.supplier_fees_paid',{price:fmt$(im.sup)}):''),'bad');if(back)answer(trn('links.n_optic_back_on_the_spares_shelf',back),'good');for(const o of off)if(o.back>0)answer(tr('own_sys.branch_to_city_is_called_off',{city:CITY[o.c].name,price:fmt$(o.back)}),'good');}
