/* ---------- the desk ---------- */
/* What needs you, worked out from the game as it is: nothing is stored but "ask me later" and what you put away. So the
   same problem is never there twice, and it is gone the moment it is solved. The most urgent five show, the rest is
   counted and one button away. Each item says what happens if you do nothing; its first button is the recommended one. */
const DESK_SHOWN=5,DESK_SAME=2,DESK_LATER=30,DESK_CAPDUE=30,DESK_HOT=0.9,DESK_DK=60,DESK_UPS=12;
// Losing this many customers in a month, and this share of them, is something to decide about.
const DESK_LOST=5,DESK_LOST_SHARE=0.05;
// A decision with a deadline gets at least this much of the running clock, in real time.
const DESK_MS=120000;
// A deadline this close is among the five, whatever else waits.
const DESK_CLOSE=14,DESK_CLOSE_RANK=2.2;
/* Put off, an item is back while there is still time to decide: a week before its deadline (until), or before it is over
   by itself (ends), 30 days at the most. Less than a day: it cannot be put off. */
const DESK_LEAD=7;
const laterDays=i=>Math.floor(Math.min(DESK_LATER,(i.until??i.ends??Infinity)-S.day-DESK_LEAD));
const deskB=(l,act,args={})=>({l,act,args});
const deskGoB=(l,act,args={})=>deskB(l,'deskGo',{act,args});
// The next wave size that would ease a full leased wave, and what the click costs (a month of the new size).
function waveUp(l){if(!l||l.kind!=='wave'||linkDown(l))return null;let t=l.tier+1;while(LT[t]&&(subWaveWhy(t,l.km,l.sub)||soldOut(l.a,l.b,t,l.cable)||!waveOk(l.a,l.b,t)))t++;
  if(!LT[t])return null;const cost=Math.round(waveMo(l.km,l.sub,t)*(l.mult||1));return {id:l.id,tier:t,cost,more:cost-l.mo};}
// The worst of these links that can be upgraded and paid for, at most DESK_UPS.
function waveUps(links){const out=[];let cost=0,more=0;for(const l of links){if(out.length>=DESK_UPS)break;const u=waveUp(l);if(!u||cost+u.cost>S.cash)continue;out.push(u);cost+=u.cost;more+=u.more;}
  return out.length?{out,cost,more}:null;}
const upsB=q=>deskB(q.out.length>1?tr('desk.upgrade_worst',{n:q.out.length,cost:fmt$(q.cost)}):tr('desk.upgrade_to',{wave:LT[q.out[0].tier].n,cost:fmt$(q.cost)}),'deskUpgrade',{ids:q.out.map(u=>u.id),cost:q.cost});
// The full links, worst first, one for each pair of cities.
function hotLinks(){const hot=new Map();
  for(const l of S.links){const cap=capOf(l);if(linkDown(l)||!(cap>0))continue;const u=(R.load[l.id]||0)/cap;if(u<DESK_HOT||cktFull(l,DESK_HOT))continue;
    const k='hot:'+[l.a,l.b].sort().join(':'),was=hot.get(k);if(!was||u>was.u)hot.set(k,{u,l});}
  return [...hot].sort((a,b)=>b[1].u-a[1].u);}
function deskItems(){
  if(!S||S.lost)return [];
  const out=[],add=i=>out.push(i),show=id=>deskGoB(tr('common.show_me'),'custGo',{id});
  if(saveFailing())add({key:'save',rank:0,bad:1,title:tr('desk.save_title'),text:tr('desk.save_text',{why:saveFailMsg()}),
    btns:[deskB(tr('common.export_save'),'exportSave'),...(UI.saveFail.full&&slotOthers().length?[deskB(tr('desk.free_up_space'),'slotSpace')]:[])]});
  if(UI.tickErr)add({key:'err',rank:1,bad:1,title:tr('desk.err_title'),text:tr('desk.err_text'),btns:[deskB(tr('common.export_save'),'exportSave'),deskB(tr('common.close'),'deskErrOk')]});
  if(S.cash<0)add({key:'red',rank:2,bad:1,later:1,title:tr('desk.red_title'),text:rule('broke')==='rescue'?tr('desk.red_rescue',{limit:fmt$(100000)}):tr('desk.red_lost',{limit:fmt$(100000)}),btns:[deskB(tr('desk.borrow'),'bank')]});
  // Good news needs no decision: it goes last.
  if(S.won&&isTier1())add({key:'win:t1',rank:20,title:tr('desk.t1_title'),text:tr('desk.t1_text',{name:S.name}),btns:[deskB(tr('desk.celebrate'),'deskWin',{w:'t1'}),deskB(tr('common.close'),'deskPut',{key:'win:t1'})]});
  if(S.baronWon)add({key:'win:baron',rank:20,title:tr('broker.glass_baron'),text:tr('desk.baron_text',{name:S.name}),btns:[deskB(tr('desk.celebrate'),'deskWin',{w:'baron'}),deskB(tr('common.close'),'deskPut',{key:'win:baron'})]});
  if(S.tut!==undefined&&S.tut!==null&&TUT[S.tut])add({key:'tut',rank:2.5,title:tr('tutorial.step_n_of_total',{n:S.tut+1,total:TUT.length}),text:TUT[S.tut].t,steps:S.tut,
    btns:[deskB(tr('common.show_me'),'deskTut'),deskB(tr('common.skip_tutorial'),'tutSkip')]});
  if(charterDue()&&S.day<=CHARTER_DAYS)add({key:'charter',rank:3,until:CHARTER_DAYS,title:tr('specialist.what_are_you_building'),text:tr('desk.charter_text',{date:dateStr(CHARTER_DAYS)}),btns:[deskB(tr('desk.choose'),'deskCharter')]});
  for(const i of S.inc){
    if(i.type==='ddos'||!(i.cost>0)||(i.slow&&i.rushed)||!(i.impact>0||i.type==='hijack'))continue;
    add({key:'inc:'+i.id,rank:3,bad:1,later:1,ends:i.until,title:plain(incTitle(i.type)),text:trn('desk.inc_text',Math.max(1,i.until-S.day),{what:plain(i.msg)}),
      get btns(){const o=incOpen(i),fix=deskB(`${esc(i.fix||tr('common.rush_repair'))} ${fmt$(i.cost)}`,'fixInc',{id:i.id});
        return o?[fix,deskGoB(tr('common.show_me'),o.a==='link'?'selLink':'focusCity',o.a==='link'?{id:o.v}:{city:o.v})]:[fix];}});}
  for(const a of ddosAll()){
    if(a.bh||!(ddosCol(a)>=0.01||ddosSf(a)<0.97))continue;
    add({key:'ddos:'+a.id,rank:3.5,bad:1,later:1,ends:a.until,title:tr('desk.ddos_title',{city:CITY[a.city].name}),text:tr('desk.ddos_text',{g:fmtG(a.gbps),date:dateStr(Math.ceil(a.until))}),btns:[deskGoB(tr('ddos.btn_dash'),'ddosOpen')]});}
  const mad=[];
  for(const b of S.biz){
    if(BIZ_T[b.type].event)continue;
    if(capPend(b)){
      if(b.due-S.day<=DESK_CAPDUE)add({key:'cap:'+b.id,rank:4,until:b.due,later:1,title:tr('desk.cap_title',{name:b.name}),text:tr('desk.cap_text',{what:plain(capWhy(b)[0]||''),pen:fmt$(Math.round(bizMo(b)*CAP_PEN))}),btns:[show(b.id)]});
      continue;}
    if(b.mood<30)mad.push(b);
    if(b.hag){const now=clBill(b,b.hag.rate);
      add({key:'hag:'+b.id+':'+b.hag.until,rank:5,until:b.hag.until,later:1,title:tr('desk.hag_title',{name:b.name}),text:tr('desk.hag_text',{now:fmt$(now),was:fmt$(bizMo(b)),date:dateStr(b.hag.until)}),
        btns:[deskB(tr('desk.meet_halfway',{p:pct(salesMeet())}),'renewMeet',{id:b.id}),deskB(tr('desk.match_it'),'renewMatch',{id:b.id}),show(b.id)]});}}
  // A few of the same trouble are one item each; a big network's crowd of them is one item, led by the worst.
  const H=hotLinks();
  if(mad.length>DESK_SAME){const b=mad.reduce((x,y)=>bizMo(y)>bizMo(x)?y:x);
    add({key:'mad:many',rank:4,bad:1,later:1,title:tr('desk.n_customers_furious',{n:custStats().furious}),text:tr('desk.mad_many_text',{name:b.name,mo:fmt$(bizMo(b))}),
      get btns(){const F=[];let cost=0;for(const x of mad){const q=reqFix(x);if(q&&cost+q.cost<=S.cash){F.push(x.id);cost+=q.cost;}}
        return [...(F.length?[deskB(trn('desk.buy_for_n',F.length,{cost:fmt$(cost)}),'deskFixAll',{ids:F,cost})]:[]),deskGoB(tr('desk.show_the_biggest'),'custGo',{id:b.id}),deskB(tr('desk.show_the_unhappy'),'custOpen',{sad:1})];}});}
  else for(const b of mad){
    add({key:'mad:'+b.id,rank:4,bad:1,later:1,title:tr('desk.mad_title',{name:b.name}),get text(){return tr('desk.mad_text',{city:clWhere(b),why:plain(bizWhy(b)[0]||'').replace(/[.!]+$/,'')});},
      get btns(){const q=reqFix(b);return q&&S.cash>=q.cost?[deskB(tr('desk.buy_needed',{cost:fmt$(q.cost)}),'deskFix',{id:b.id,cost:q.cost}),show(b.id)]:[show(b.id)];}});}
  const m=S.diary&&S.diary[0],G=m&&m.k===monthOf(S.day)&&m.lost;
  if(G&&G.n>=Math.max(DESK_LOST,Math.ceil(S.biz.length*DESK_LOST_SHARE))){
    const why=Object.keys(G.why).sort((a,b)=>G.why[b]-G.why[a])[0],price=['cheap','price','peers','peer'].includes(why);
    // Next month it counts anew.
    add({key:'lost:'+m.k,rank:4.5,bad:1,later:1,ends:S.day+monLen(S.day)-cal(S.day).d+1,title:tr('desk.lost_title',{n:G.n}),text:tr('desk.lost_text',{why:CL_WHY[why]?tr(CL_WHY[why].l):tr('lifecycle.why_other'),mo:fmt$(G.mo)}),
      get btns(){if(price)return [deskB(tr('sales.desk'),'salesOpen'),deskB(tr('desk.all_customers'),'custOpen')];
        const q=why==='sad'?waveUps(H.map(x=>x[1].l)):null;return [...(q?[upsB(q)]:[]),deskB(tr('desk.show_the_unhappy'),'custOpen',{sad:1})];}});}
  if(mkOn())add({key:'monkey:'+S.monkey.start,rank:6,title:tr('desk.monkey_title'),text:tr('desk.monkey_text',{date:dateStr(S.monkey.until)}),
    btns:[deskB(tr('desk.let_it_play'),'deskPut',{key:'monkey:'+S.monkey.start}),...mkBananaActs().map(a=>deskB(a.l,a.act,a.args))]});
  const hotB=l=>deskGoB(tr('common.show_me'),'selLink',{id:l.id}),ends=l=>({a:CITY[l.a].name,b:CITY[l.b].name});
  // The upgrade is priced only when the desk shows it: the top bar just counts.
  const more=q=>q?' '+tr('desk.upgrade_more',{more:fmt$(q.more)}):'';
  if(H.length>DESK_SAME){const {u,l}=H[0][1];let q;const ups=()=>q===undefined?q=waveUps(H.map(x=>x[1].l)):q;
    add({key:'hot:many',rank:6.5,later:1,bar:u,title:tr('desk.n_links_full',{n:H.length}),get text(){return tr('desk.hot_many_text',{...ends(l),p:pct(u)})+more(ups());},
      get btns(){return [...(ups()?[upsB(ups())]:[]),deskGoB(tr('desk.show_the_worst'),'selLink',{id:l.id}),deskB(tr('desk.all_full_links'),'deskLinks')];}});}
  else for(const [key,{u,l}] of H){let q;const ups=()=>q===undefined?q=waveUps([l]):q;
    add({key,rank:7-Math.min(1,u)/2,later:1,bar:u,title:tr('desk.hot_title',ends(l)),get text(){return tr('desk.hot_text',{p:pct(u)})+more(ups());},get btns(){return ups()?[upsB(ups()),hotB(l)]:[hotB(l)];}});}
  if(S.dk)for(const c in S.dk.add)for(const x of S.dk.add[c]){if(S.day-x.day>=DESK_DK)continue;const key='dk:'+c+':'+x.day;
    add({key,rank:8,title:tr('desk.dk_title',{ix:ixName(c)}),text:tr('desk.dk_text',{addon:x.n,price:fmt$(x.mo)}),btns:[deskB(tr('common.opt_out'),'deskOptOut',{city:c,n:x.n}),deskB(tr('desk.keep_it'),'deskPut',{key})]});}
  const p=optxOn()&&S.optx.mode==='ask'&&S.optx.prop[0];
  if(p)add({key:'optx:'+String(p.k).replace(/[^\w.-]/g,':'),rank:8.5,later:1,title:tr('desk.optx_title'),text:tr('desk.optx_text',{route:cmRouteName(p),cost:fmt$(p.cost),pb:p.pb}),
    btns:[deskB(tr('optx.build',{cost:fmt$(p.cost)}),'deskBuild'),deskB(tr('common.open'),'optxOpen')]});
  if(UI.update)add({key:'ver:'+UI.update.v,rank:9,title:tr('release_notes.new_version_is_out',{v:UI.update.v}),text:tr('desk.ver_text',{what:UI.update.top}),btns:[deskB(tr('common.reload_now'),'updateNow'),deskB(tr('common.later'),'updateLater')]});
  const L=S.later||{},D=S.deskSeen||{};
  const rank=i=>i.until!==undefined&&i.until-S.day<=DESK_CLOSE?Math.min(i.rank,DESK_CLOSE_RANK):i.rank;
  return out.filter(i=>D[i.key]===undefined&&!(L[i.key]>S.day)).sort((a,b)=>rank(a)-rank(b)||(a.until??1e9)-(b.until??1e9));}

// What runClock() may run at: the chosen speed, but slow enough that every open deadline keeps its real time.
function deskPace(dt){
  let v=UI.speed*(UI.speed===8&&adm('fast')?4:1);if(!v)return 0;
  // An AI client's pace is set, not watched for a decision: nothing slows it.
  if(UI.clockLocked)return v;
  if(UI.deskTimeOf!==S){UI.deskTimeOf=S;UI.deskTime=new Map();}
  const T=UI.deskTime;
  for(const i of UI.deskDue||[]){const left=DESK_MS-(T.get(i.key)||0),days=i.until-S.day;if(left>0&&days>0)v=Math.min(v,days*DAY_MS/left);}
  for(const i of UI.deskDue||[])T.set(i.key,(T.get(i.key)||0)+dt);
  return v;}
// Counted for the top bar; every open deadline is what the clock watches, shown or not.
function deskCount(){const L=deskItems();UI.deskDue=L.filter(i=>i.until!==undefined);return L;}

/* ---------- the pages under the top bar ---------- */
const PAGES={desk:()=>deskHtml(),diary:()=>diaryHtml(),paper:()=>paperHtml(),bank:()=>bankHtml(),admin:()=>adminHtml()};
const RAIL=[['map','🗺️',N_('desk.map'),'pageClose'],['bank','🏢',N_('desk.company'),'bank']];
function openPage(p){UI.page=p;UI._pgh=null;UI.confirm=null;$('dash').hidden=true;renderHUD();renderPage();}
function closePage(){if(!UI.page)return;UI.page=null;renderHUD();renderPage();}
function renderPage(){
  const el=$('page');if(!el)return;checkLayer();
  if(!S||!UI.started||!UI.page){el.hidden=true;document.body.classList.remove('paged');return;}
  document.body.classList.add('paged');
  const html=`<nav class="rail card">${RAIL.map(([k,i,l,a])=>`<button data-act="${a}"${UI.page===k?' class="on" aria-current="page"':''}><span aria-hidden="true">${i}</span>${tr(l)}</button>`).join('')}</nav><section class="win card">${PAGES[UI.page]()}</section>`;
  el.hidden=false;if(html!==UI._pgh){UI._pgh=html;morph(el,html);}}
const pageHead=(t,tools='')=>`<header class="winh"><h2>${t}</h2><div class="btns">${tools}</div></header>`;
const pageBar=(u,cls='')=>`<div class="pbar ${cls}"><i style="width:${Math.round(Math.min(1,Math.max(0,u))*100)}%"></i></div>`;

// The first steps as a list, what is done ticked off.
const deskSteps=n=>`<ol class="steps">${TUT.map((t,k)=>`<li class="${k<n?'done':k===n?'now':''}">${k<n?'✓ ':''}${tr(t.s)}</li>`).join('')}</ol>`;
function deskItemHtml(i){
  return `<article class="di${i.bad?' bad':''}" data-key="${esc(i.key)}"><h3>${esc(i.title)}</h3>${i.steps!==undefined?deskSteps(i.steps):''}<p>${esc(i.text)}</p>${i.bar!==undefined?`<div class="dibar">${pageBar(i.bar,barCls(i.bar))}<b>${pct(i.bar)}</b></div>`:''}
    <div class="btns">${i.btns.map((b,n)=>btn(b.l,b.act,b.args,n?'ghost':'')).join('')}${i.later&&laterDays(i)>=1?btn(trn('desk.ask_me_in_n_days',laterDays(i)),'deskLater',{key:i.key},'ghost'):''}</div></article>`;}
// What is being built: fiber being laid (one line for each cable system), direct links on their way, a licence applied for.
function deskProjects(){
  const by=new Map(),out=[];
  for(const l of S.links){if(l.kind!=='df'||!(l.ready>S.day))continue;const k=l.cs||l.id,x=by.get(k)||{name:l.cname||tr('desk.a_to_b',{a:CITY[l.a].name,b:CITY[l.b].name}),ready:0,done:0,n:0};
    x.ready=Math.max(x.ready,l.ready);x.done+=layDone(l,S.day);x.n++;by.set(k,x);}
  for(const x of by.values())out.push({name:x.name,ready:x.ready,u:x.done/x.n});
  // Without a start day of its own, a delivery's bar runs over the usual wait.
  const wait=(name,ready,days)=>out.push({name,ready,u:Math.max(0,1-(ready-S.day)/Math.max(days,ready-S.day))});
  for(const p of S.pni){const ready=p.ready>S.day?p.ready:p.up&&p.up.ready>S.day?p.up.ready:0;if(ready)wait(tr('desk.pni_with',{net:NET[p.net].name,city:CITY[p.city].name}),ready,30);}
  if(S.cnLic.state==='pending'&&S.cnLic.ready>S.day)wait(tr('desk.china_license'),S.cnLic.ready,CN_LIC_DAYS);
  return out.sort((a,b)=>a.ready-b.ready);}
function deskHtml(){
  // The counted ones are a page further on.
  const items=deskCount(),from=UI.deskFrom<items.length?UI.deskFrom||0:0,shown=items.slice(from,from+DESK_SHOWN),more=items.length-from-shown.length,P=deskProjects(),m=S.diary&&S.diary[0],month=m&&m.k===monthOf(S.day)?m:null;
  const q=(S.hist||[]).slice(-90),sum=f=>q.reduce((a,h)=>a+f(h)/monLen(h.d),0),rev=sum(h=>h.rev),cost=sum(h=>h.cost),N=S.news||[];
  // As many projects as fit under the items.
  const room=[6,4,3,2,0,0][shown.length];
  const projects=P.length&&room?`<section class="box projects"><h3>${tr('desk.your_big_projects')}</h3>${P.slice(0,room).map(x=>
    `<div class="prow"><div class="grow"><b>${esc(x.name)}</b><span>${trn('desk.ready_in_n_days',x.ready-S.day,{date:dateStr(x.ready)})}</span></div>${pageBar(x.u,'blue')}<b>${pct(x.u)}</b></div>`).join('')}${P.length>room?`<p class="more">${tr('desk.n_more',{n:P.length-room})}</p>`:''}</section>`:'';
  const kv=(l,v,ok)=>`<div class="kv"><span>${ok?'✓ ':''}${l}</span><b>${v}</b></div>`;
  // Losses are not something handled.
  const side=[
    month?`<section class="box handled"><h3>${tr('desk.handled_in_month',{month:MONTHS[cal(S.day).m]})}</h3>${Object.keys(DIARY_GROUPS).filter(g=>month.n[g]).slice(0,6).map(g=>kv(tr(DIARY_GROUPS[g]),month.n[g],g!=='left'&&g!=='fine')).join('')}</section>`:'',
    q.length?`<section class="box results"><h3>${trn('desk.last_n_days',q.length)}</h3><div class="figs"><div><span>${tr('desk.revenue')}</span><b>${fmt$(rev)}</b></div><div><span>${tr('desk.running_costs')}</span><b>${fmt$(cost)}</b></div><div><span>${tr('desk.profit')}</span><b class="${rev<cost?'down':''}">${fmt$(rev-cost)}</b></div></div></section>`:'',
    N.length?`<section class="box packet"><h3>${tr('desk.daily_packet')}</h3><p class="head">${esc(N[0].t)}</p>${newsBtn(N[0])}${N[1]&&shown.length<4?`<p class="second">${esc(N[1].t)}</p>${newsBtn(N[1])}`:''}</section>`:''].join('');
  return pageHead(tr('desk.desk'),btn(tr('desk.diary'),'diaryOpen',{},'ghost')+btn(tr('desk.daily_packet'),'paperOpen',{},'ghost'))
    +`<div class="desk${shown.length>3?' many':''}"><div class="dcol">${shown.map(deskItemHtml).join('')||`<p class="nothing">${tr('desk.nothing_to_decide')}</p>`}${more||from?`<div class="btns more">${more?btn(tr('desk.n_more',{n:more}),'deskMore',{from:from+DESK_SHOWN},'ghost'):''}${from?btn(tr('desk.most_urgent'),'deskMore',{from:0},'ghost'):''}</div>`:''}${projects}</div><aside class="dside">${side}</aside></div>`;}
const newsBtn=x=>x.go?`<div class="btns">${btn(tr('desk.open_deals'),'deskNews',{go:x.go},'ghost sm')}</div>`:'';

function diaryHtml(){
  const D=S.diary||[];
  return pageHead(tr('desk.diary'),btn(tr('desk.desk'),'deskOpen',{},'ghost'))
    +`<div class="scrolls months">${D.map(m=>`<section class="box"><h3>${MONTHS[m.k%12]} ${tr('desk.year_n',{y:Math.floor(m.k/12)})}</h3>${Object.keys(DIARY_GROUPS).filter(g=>m.n[g]).map(g=>`<div class="kv"><span>${tr(DIARY_GROUPS[g])}</span><b>${m.n[g]}</b></div>`).join('')}${m.l.map(x=>`<p class="line">${esc(x.t)} <span>${dateStr(x.d)}</span></p>`).join('')}</section>`).join('')}</div>`;}
function paperHtml(){
  return pageHead(tr('desk.daily_packet'),btn(tr('desk.desk'),'deskOpen',{},'ghost'))
    +`<div class="scrolls paper">${(S.news||[]).map(x=>`<p><span>${dateStr(x.d)}</span><em>${esc(x.t)}</em>${x.go?btn(tr('desk.open_deals'),'deskNews',{go:x.go},'ghost sm'):''}</p>`).join('')}</div>`;}
