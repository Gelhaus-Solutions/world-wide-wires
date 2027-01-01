/* ---------- level progress (#34) ---------- */
const pRow=x=>`<div class="kv"><span>${esc(x.l)}</span><b>${esc(x.txt)}</b></div>${x.max?`<div class="bar ${x.v>=x.max?'':'warn'}"><i style="width:${Math.min(100,x.max?x.v/x.max*100:0)}%"></i></div>`:''}`;
// Rounded down while short of the mark, so 5,996 Gbps never reads as 6.00 Tbps of a 6 Tbps level.
const fmtGDown=g=>{const st=g>=1e6?(g>=1e7?1e5:1e4):g>=1000?(g>=1e4?100:10):g>=100?1:0.1;return fmtG(Math.floor(g/st+1e-9)*st);};
function lvlItems(){const lv=S.lvl||1,pk=(S.stats.peak||0)+LV_EPS,pops=lvPlaces(),G=(l,v,max,txt)=>({l,v,max,txt});if(!LV_REQ[lv])return [];const q=lvNeed(lv),ql=qlKind();
  // Levels 14 up ask for the traffic of the day, not the record, and a test of their own (60-features/99-quality-levels.js).
  const now=R.served+LV_EPS,out=[ql?G(tr('quality.carried_today'),now,QL_G0,`${now<QL_G0?fmtGDown(now):fmtG(now)} / ${fmtG(QL_G0)}`):G(tr('progress.peak_ip_traffic'),pk,q.pk,`${pk<q.pk?fmtGDown(pk):fmtG(pk)} / ${fmtG(q.pk)}`),G(lvPlacesLabel(),pops,q.pops,`${pops} / ${q.pops}`)],rg=q.reg;if(rg)out.push(G(tr('common.continents'),lvRegions(),rg,`${lvRegions()} / ${rg}`));
  return ql?out.concat(qlItems(ql)):out;}
// Circuits, waves and fiber carry no IP, so they never move the peak a level asks for: say so to whoever sells them (#635).
const lvIpNote=()=>!qlKind()&&S.biz.some(b=>{const T=BIZ_T[b.type];return T&&(T.l2||T.fiber);})?`<div class="meta">${tr('progress.only_ip_traffic_counts_toward')}</div>`:'';
// Lost Tier 1 status explains itself where you look for it, not only in a message you may have missed (#73).
const t1Note=()=>S.won&&!isTier1()?`<p class="why">${tr('progress.not_tier_1_right_now_why',{why:esc(t1Why())})}</p>`:'';
function lvlCard(){const lv=S.lvl||1,nx=lvInfo(lv),L=lvInfo(lv-1);
  return `<div class="pcard lv"><div class="eyebrow">${lvEyebrow(lv)}</div><div class="pt">${esc(L.n)}</div><button class="lvq meta${leftFolded('lvq')?' open':''}" data-act="leftFold" data-args='{"k":"lvq"}' aria-expanded="${leftFolded('lvq')}"><i>${esc(L.q)}</i></button>${t1Note()}${nx?`<div class="meta">${tr('progress.next_name_unlocks_what',{name:esc(nx.n),what:esc(lc1(nx.unlock))})}</div>${broker()?`<div class="meta">🚢 ${tr('broker.your_glass_gear_is_already_yours')}</div>`:''}${lvlItems().map(pRow).join('')}${lvIpNote()}`:`<div class="meta">${lvNext(null)}</div>`}${qlBtn()}</div>`;}
