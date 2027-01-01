/* ---------- the admin panel: the tools that need a choice, and the switches the rules ask about ---------- */
// "Damage off": while anything is broken or under attack, no money and no customers are lost to it.
function admCalm(){return adm('calm')&&(S.inc.length>0||!!S.ev.ddos);}
// "Stop the calendar": money still comes in and goes out, the date and everything that waits for it stand still.
// Loan payments stop too: nothing is taken off what is owed while the date stands.
function admIdleDay(){if(S&&!S.lost&&rule('clock'))S.cash+=(R.revMo-R.costMo+((R.cost&&R.cost.loans)||0))/monLen(S.day);}
// "Sharks bite cables": now and then one of your undersea cables, for a few days.
function admSharks(d){
  if(!adm('sharks')||Math.random()>=0.12)return;const L=S.links.filter(l=>l.sub&&l.kind!=='vxc'&&!linkDown(l));if(!L.length)return;const l=pick(L),until=d+4;
  l.cut=Math.max(l.cut||0,until);const v={a:CITY[l.a].name,b:CITY[l.b].name};
  addInc({type:'cut',ref:l.id,until,msg:tr('admin.shark_bit',v),cost:crewCost(l),fix:tr('common.rush_repair')},'');}

/* ----- customers ----- */
const ADM_KINDS=['dia','game','host','isp','stream','edu','gpu','scrub'];
function admAddCustomers(type,n,city){
  const T=BIZ_T[type];if(!T||!ADM_KINDS.includes(type)||!S.pops[city])return false;
  for(let i=0;i<Math.min(25,n);i++){const list=(T.names||BIZ_N),free=list.filter(x=>!S.usedNames.includes(x)),name=free.length?free[i%free.length]:list[i%list.length];useName(name);
    S.biz.push(clSign(offerCustomer({id:uid(),city,city2:null,name,type,bw:T.opts[0],rate:Math.round((CITY[city].au?T.rate*AU_ARPU:T.rate)*mkt()),reqs:[]})));}}
// Fiber, events and capacity deals have terms of their own; a latency contract is never bigger than its type sells.
const admGrows=b=>{const T=BIZ_T[b.type];return !!T&&!T.fiber&&!T.event&&!T.sla&&!T.cap;};
function admDoubleTraffic(){const L=S.biz.filter(admGrows);if(!L.length)return false;for(const b of L)b.bw*=2;}
const admSame=(a,b)=>a!==b&&a.type===b.type&&a.city===b.city&&(a.city2||null)===(b.city2||null);
const admMergeable=b=>admGrows(b)&&!b.sites;
function admMerge(x,y){
  const a=S.biz.find(b=>b.id===x),b=S.biz.find(q=>q.id===y);if(!a||!b||!admSame(a,b)||!admMergeable(a)||!admMergeable(b))return false;
  const bw=a.bw+b.bw;a.rate=(a.rate*a.bw+b.rate*b.bw)/bw;a.bw=bw;a.mood=Math.round((a.mood+b.mood)/2);a.reqs=[...new Set([...(a.reqs||[]),...(b.reqs||[])])];delete a.hag;
  S.biz=S.biz.filter(q=>q!==b);}
const ADM_MOODS=[['100',N_('admin.mood_happy')],['60',N_('admin.mood_unsure')],['20',N_('admin.mood_angry')]];
const ADM_MONTHS=[['0',N_('admin.contract_keep')],['12',N_('admin.contract_year')],['36',N_('admin.contract_three')]];
// What a customer pays a month is its rate, or its rate for each Gbps.
const admPerG=b=>{const T=BIZ_T[b.type];return !T.fiber&&!T.event;};
function admChange(id,name,price,mood,months){
  const b=S.biz.find(x=>x.id===id);if(!b)return false;const before=JSON.stringify(b);
  name=String(name||'').trim().slice(0,80);if(name)b.name=name;
  if(Number.isFinite(price)&&price>=0&&!BIZ_T[b.type].event&&Math.round(price)!==Math.round(bizMo(b))){b.rate=admPerG(b)?price/b.bw:price;delete b.hag;}
  if(ADM_MOODS.some(m=>+m[0]===mood)){b.mood=mood;b.warned=b.warn60=false;}
  if(months>0&&clOn(b)){b.te=Math.max(b.te||S.day,S.day)+Math.round(months*365/12);delete b.hag;}
  return JSON.stringify(b)===before?false:undefined;}

/* ----- the network ----- */
// A wave that rents from nobody: no monthly fee, up at once, between any two cities somebody sells a circuit between.
function admCable(a,b){
  if(!CITY[a]||!CITY[b]||a===b||noTalk(a,b))return false;
  for(const c of [a,b]){if(!S.pops[c]){if(!cityOn(c))return false;S.pops[c]={day:S.day,bb:null,boost:0,down:0,routers:1,gen:false};}
    while(!portRoom(c,1)&&S.pops[c].routers<64)S.pops[c].routers++;}
  const border=cnCity(a)!==cnCity(b),wr=waveRoute(a,b,1,border)||{km:linkKm(a,b),sub:isSub(a,b),cab:null,wm:1},id=uid();
  S.links.push({id,a,b,kind:'wave',border,premium:false,tier:LT.length-1,km:wr.km,sub:wr.sub,cable:wr.cab,mo:0,mult:wr.wm||1,trench:wr.cab?'cab:'+wr.cab:id,cut:0,day:S.day});}
// The player's own way to hand a cable or a city back, with the fees refunded and a city's building price with them.
function admRemove(v){
  const id=v.slice(2);
  if(v[0]==='l'){const l=S.links.find(x=>x.id===id);if(!l)return false;const cash=S.cash;S.cash=Math.max(S.cash,etfL(l));UI.confirm=id;ACT[l.kind==='vxc'?'cancelVxc':'rmLink']({id});
    S.cash=Math.max(cash,S.cash);return S.links.includes(l)?false:undefined;}
  if(!S.pops[id]||Object.keys(S.pops).length<2)return false;const cash=S.cash+popCost(id);decommission([id]);S.cash=cash;}
// A private interconnect with every network that is in one of your cities and will have you, where a port is free.
function admLinkAll(){
  let n=0;const cities=Object.keys(S.pops).filter(popUp).sort((a,b)=>CITY[b].P-CITY[a].P);
  for(const net of NETS){if(merged(net.id)||S.pni.some(p=>p.net===net.id))continue;
    for(const c of cities){const q=pniQuote(c,net.id,pniG1(net.id)?-1:pniMin(net.id));if(!q||q.why)continue;S.pni.push({id:uid(),city:c,net:net.id,tier:q.tier,g1:q.g1||undefined,ready:S.day});n++;break;}}
  return n?undefined:false;}
