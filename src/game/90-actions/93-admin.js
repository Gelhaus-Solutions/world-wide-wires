/* ---------- the admin panel: what it does ---------- */
/* Every tool can be undone: a copy of the game is taken before it runs. The last one is also stored beside the save, so it
   can still be taken back after a reload. Switches live in S.admin, the game's rules ask adm(). Using any tool marks the
   save "admin used", and undo does not take the mark back. */
function adm(k){return !!(S&&S.admin&&S.admin[k]);}
const ADM_SWITCHES=['noCrises','calm','twice','double','free','noUpkeep','banksYes','mktHold','buildDay','permits','fast','stopCal','nothingBreaks','noLimit','noDelay','stay','yes','love','allYes','gold','sharks'];
const ADM_STACK=10,ADM_KEY='ww-undo:',ADM_BIG=1e6;
let admStack=[];
// A bankruptcy takes the network out of its slot; what an admin tool did before it can still be taken back.
const admMine=e=>!!S&&e.asn===S.asn&&(e.slot===UI.slot||!!S.lost&&!UI.slot);
const admSnap=label=>({label,at:Date.now(),slot:UI.slot,asn:S.asn,txt:JSON.stringify(packSave(S))});
// The last one goes to storage too. A save too big for it keeps undo until the page closes.
function admStore(e){
  if(!e.slot)return;const k=ADM_KEY+e.slot,put=data=>{try{localStorage.setItem(k,JSON.stringify({label:e.label,at:e.at,asn:e.asn,data}));e.stored=true;}catch(err){lsDel(k);e.stored=false;}renderPage();};
  if(e.txt.length>=ADM_BIG&&gzOk()){lsDel(k);gzip(e.txt).then(v=>{if(admStack[admStack.length-1]===e)put(v);},err=>console.error('[tubes] packing the undo copy failed',err));}
  else put(e.txt);}
// What storage holds for this network, or null. Read once for each network, and after every change.
function admStored(){
  if(!S||!UI.slot)return null;
  try{const o=JSON.parse(lsGet(ADM_KEY+UI.slot)||'null');return o&&typeof o.data==='string'&&typeof o.label==='string'&&o.asn===S.asn?o:null;}catch(e){return null;}}
function admPush(e){admStack=admStack.filter(admMine);admStack.push(e);if(admStack.length>ADM_STACK)admStack.shift();admStore(e);}
// After a change that did not come from the game's own rules.
function admDone(){compute();purgeInc();renderAll();save(true);}
// Run one tool. fn may say false: then nothing happened.
function admDo(label,fn){
  if(!S||UI.admBusy)return false;rwFinish();const e=admSnap(label);
  if(opsQuiet(fn)===false)return false;
  if(!S)return false;S.adminUsed=true;UI.admOwn=true;admPush(e);admDone();return true;}
function admRestore(txt){
  rwFinish();UI.admOwn=true;const s=JSON.parse(txt);S=migrate(s);S.adminUsed=true;UI.sel=null;UI.confirm=null;UI.undo=null;compute();renderAll();save(true);}
// Take back the action that was n from the top (0: the last one), and all after it.
function admUndo(n=0){
  if(!S||UI.admBusy)return;const mine=admStack.filter(admMine);
  if(mine.length){const i=mine.length-1-n,e=mine[i];if(!e)return;admStack=mine.slice(0,i);lsDel(ADM_KEY+UI.slot);if(admStack.length)admStore(admStack[admStack.length-1]);
    if(!UI.slot&&e.slot){UI.slot=e.slot;SLOT.no.delete(e.slot);slotClaim(e.slot,true,()=>{});}
    admRestore(e.txt);answer(tr('admin.undone',{what:esc(e.label)}),'good');renderPage();return;}
  const o=admStored();if(!o||n)return;
  // A packed copy is unpacked in the background: it goes back only into the game it was asked for.
  const game=S,go=t=>{if(S!==game)return;lsDel(ADM_KEY+UI.slot);try{admRestore(t);}catch(err){console.error('[tubes] undo failed',err);answer(tr('admin.undo_failed'),'bad');return;}answer(tr('admin.undone',{what:esc(o.label)}),'good');renderPage();};
  if(o.data.startsWith(GZ))gunzip(o.data).then(go,()=>answer(tr('admin.undo_failed'),'bad'));else go(o.data);}

/* ----- days, played through in small portions so the page stays alive ----- */
const ADM_CHUNK_MS=40,ADM_DAYS=3650;
function admSkip(label,days){
  days=Math.min(ADM_DAYS,Math.max(1,Math.round(+days||0)));if(!S||UI.admBusy||S.lost||!rule('clock'))return;
  if(adm('stopCal')){answer(tr('admin.calendar_stopped'),'bad');return;}
  rwFinish();const e=admSnap(label),game=S;setSpeed(0);S.adminUsed=true;
  const b=UI.admBusy={n:0,days,stop:false};
  const step=()=>{
    if(S!==game){UI.admBusy=null;return;}
    const t=performance.now();
    opsQuiet(()=>{while(b.n<days&&!b.stop&&!S.lost&&performance.now()-t<ADM_CHUNK_MS){dayTick();b.n++;}});
    if(b.n<days&&!b.stop&&!S.lost){renderHUD();renderPage();setTimeout(step,0);return;}
    UI.admBusy=null;admPush(e);admDone();renderPage();};
  step();}

/* ----- what the tools do ----- */
const admCuts=(links,days)=>{for(const l of links)l.cut=Math.max(l.cut||0,S.day+days);};
const admBreakCity=(city,days)=>{const p=S.pops[city];if(!p)return false;p.down=Math.max(p.down||0,S.day+days);
  addInc({type:'power',ref:city,until:p.down,msg:tr('admin.city_dark',{city:CITY[city].name}),cost:7000,fix:tr('incidents.rent_a_generator')});};
const admCut=(l,days)=>{if(!l)return false;admCuts([l],days);addInc({type:'cut',ref:l.id,until:S.day+days,msg:tr('admin.cable_cut',{a:CITY[l.a].name,b:CITY[l.b].name}),cost:crewCost(l),fix:tr('common.rush_repair')});};
// Longer by some days, together with what it has broken.
function incStretch(i,days){
  i.until+=days;const T=i.type,u=i.until,max=(o,k)=>{if(o&&o[k]>=S.day)o[k]=Math.max(o[k],u);},link=()=>S.links.find(l=>l.id===i.ref);
  if(LINKCUT_TR.includes(T))S.links.filter(l=>cutHits(l,i.ref)).forEach(l=>max(l,'cut'));
  else if(LINKCUT_ID.includes(T))max(link(),'cut');
  else if(POPDOWN.includes(T))max(S.pops[i.ref],'down');
  else if(IXDOWN.includes(T))max(S.ev.ixdown,i.ref);
  else if(TDOWN.includes(T))max(S.transit.find(t=>t.id===i.ref),'down');
  else if(T==='ctrlplane')for(const id of i.links||[])max(S.links.find(l=>l.id===id),'cut');
  else if(T==='fabric')max(S.ev.fab,i.ref);
  else if(T==='mtu')max(link(),'deg');
  else if(T==='ring')max(S.pops[i.ref],'ringcut');
  else if(T==='ac')max(S.pops[i.ref],'hot');
  else if(T==='amp'||T==='roadmff')max(link(),'eqDown');
  else if(T==='rpki'||T==='hijack')max(S.ev.rpki,'until');
  else if(T==='ddos'){const a=ddosAll(S,false).find(a=>i.atk?a.id===i.atk:a.city===i.ref);max(a,'until');}}
// Twice as long to go, and twice the bill (an attack: twice the traffic).
function admWorse(i){incStretch(i,Math.max(1,i.until-S.day));if(i.cost>0)i.cost*=2;if(i.type==='ddos'){const a=ddosAll().find(a=>i.atk?a.id===i.atk:a.city===i.ref);if(a)a.gbps*=2;}}
function admRandom(){if(Math.random()<0.6)fireFailure();else runNow(eventRun());}
const admSkipAll=()=>{for(const i of S.inc.slice())clearInc(i);for(const a of ddosAll()){ddosDone(a);ddosDrop(a);}};
function admSolve(i){if(!(i.cost>0)||i.type==='ddos')return false;S.cash=Math.max(S.cash,i.cost);ACT.fixInc({id:i.id});}
const admSolvable=()=>S.inc.filter(i=>i.cost>0&&i.type!=='ddos'&&!(i.slow&&i.rushed));
const admRepair=()=>{admSkipAll();for(const l of S.links){l.cut=0;delete l.loss;delete l.eqDown;if(l.deg)delete l.deg;}for(const c in S.pops){const p=S.pops[c];p.down=0;delete p.ringcut;delete p.hot;}for(const t of S.transit)t.down=0;};
function admFinish(){
  for(const l of S.links)if(l.kind==='df'&&l.ready>S.day){setCableReady(l,S.day);delete l.lay;}
  for(const p of S.pni){if(p.ready>S.day)p.ready=S.day;if(p.up){p.up.ready=S.day;pniUpDone(p);}}
  if(S.cnLic.state==='pending')S.cnLic.state='ok';}
function admEveryCity(){for(const C of CITIES){if(S.pops[C.id]||C.off||cnPark(C)||(C.cn&&!cnOk())||!bizCity(C.id))continue;S.pops[C.id]={day:S.day,bb:null,boost:0,down:0,routers:1,gen:false};}}
// What switching one on does right away, besides being asked by the rules from then on.
const ADM_ON={
  fast:()=>setSpeed(8),
  permits:()=>{if(S.cnLic.state==='pending')S.cnLic.state='ok';},
  allYes:()=>{for(const k of ['landban','gulf','runet','sanction'])delete S.ev[k];},
  yes:()=>{for(const b of S.biz)delete b.hag;},
  love:()=>{for(const i of S.inc.filter(i=>i.type==='depeer'))clearInc(i);S.ev.depeer=0;},
};
const admFlip=(k,on)=>{const A=S.admin||(S.admin={});if(on){A[k]=k==='mktHold'?mkt():true;if(ADM_ON[k])ADM_ON[k]();}else delete A[k];};

/* ----- what the pickers offer ----- */
const admCities=()=>Object.keys(S.pops).sort((a,b)=>CITY[b].P-CITY[a].P).map(c=>[c,CITY[c].name,'']);
const admLinks=()=>S.links.filter(l=>l.kind!=='vxc'&&!linkDown(l)).sort((a,b)=>(R.load[b.id]||0)-(R.load[a.id]||0)).map(l=>[l.id,`${CITY[l.a].name} ⇄ ${CITY[l.b].name}`,fmtG(R.load[l.id]||0)]);
const admCustomers=L=>L.slice().sort((a,b)=>bizMo(b)-bizMo(a)).map(b=>[b.id,`${b.name}, ${CITY[b.city].name}`,tr('common.price_mo',{price:fmt$(bizMo(b))})]);

/* ----- the tools, group by group, in the panel's order. run: at once; sw: a switch; view: asks first (list(picked): what
   can be picked next, pick(picked): runs with all of it, steps: how many picks); look: shows something, changes nothing ----- */
const ADM_GROUPS=[
  ['crises','🔥',N_('admin.g_crises')],['money','💰',N_('admin.g_money')],['time','⏱️',N_('admin.g_time')],['network','🌐',N_('admin.g_network')],
  ['customers','🙂',N_('admin.g_customers')],['partners','🤝',N_('admin.g_partners')],['company','🏢',N_('admin.g_company')],['world','🌍',N_('admin.g_world')],
  ['see','👁️',N_('admin.g_see')],['fun','🎉',N_('admin.g_fun')]];
const ADM_TOOLS={
  skipAll:{g:'crises',l:N_('admin.skip_all'),run:()=>admSkipAll()},
  solveAll:{g:'crises',l:N_('admin.solve_all'),run:()=>{const L=admSolvable();if(!L.length)return false;for(const i of L)admSolve(i);}},
  answers:{g:'crises',l:N_('admin.answers'),look:()=>{UI.admAnswers=true;admShow('crises');}},
  random:{g:'crises',l:N_('admin.random'),run:()=>admRandom()},
  noCrises:{g:'crises',l:N_('admin.no_crises'),sw:1},
  calm:{g:'crises',l:N_('admin.damage_off'),sw:1},
  ten:{g:'crises',l:N_('admin.ten'),run:()=>{for(let i=0;i<10;i++)admRandom();}},
  twice:{g:'crises',l:N_('admin.twice'),sw:1},
  cash:{g:'money',l:N_('admin.set_cash'),view:'number'},
  billion:{g:'money',l:N_('admin.add_billion'),run:()=>{S.cash+=1e9;}},
  double:{g:'money',l:N_('admin.double'),sw:1},
  free:{g:'money',l:N_('admin.free'),sw:1},
  noUpkeep:{g:'money',l:N_('admin.no_upkeep'),sw:1},
  noLoans:{g:'money',l:N_('admin.clear_loans'),run:()=>{if(!S.loans.length)return false;S.loans=[];}},
  broke:{g:'money',l:N_('admin.go_broke'),run:()=>{S.cash=-200000;}},
  price:{g:'money',l:N_('admin.transit_price'),view:'choice'},
  banksYes:{g:'money',l:N_('admin.banks_yes'),sw:1},
  mktHold:{g:'money',l:N_('admin.hold_prices'),sw:1},
  jump:{g:'time',l:N_('admin.jump'),view:'number'},
  skip30:{g:'time',l:N_('admin.skip_30'),days:30},
  skipYear:{g:'time',l:N_('admin.skip_year'),days:365},
  finish:{g:'time',l:N_('admin.finish'),run:()=>admFinish()},
  buildDay:{g:'time',l:N_('admin.build_day'),sw:1},
  permits:{g:'time',l:N_('admin.permits'),sw:1},
  fast:{g:'time',l:N_('admin.fast'),sw:1},
  stopCal:{g:'time',l:N_('admin.stop_calendar'),sw:1},
  repair:{g:'network',l:N_('admin.repair'),run:()=>admRepair()},
  nothingBreaks:{g:'network',l:N_('admin.nothing_breaks'),sw:1},
  noLimit:{g:'network',l:N_('admin.no_limit'),sw:1},
  gear:{g:'network',l:N_('admin.best_gear'),run:()=>{for(const c in S.pops)S.pops[c].rgen=RG.length-1;}},
  cable:{g:'network',l:N_('admin.cable'),view:'list',steps:2,
    list:([a])=>CITIES.filter(C=>cityOn(C.id)&&C.id!==a&&!(a&&noTalk(a,C.id))).sort((x,y)=>!!S.pops[y.id]-!!S.pops[x.id]||y.P-x.P).map(C=>[C.id,C.name,S.pops[C.id]?tr('admin.your_site'):'']),
    pick:([a,b])=>admCable(a,b)},
  everyCity:{g:'network',l:N_('admin.every_city'),run:()=>admEveryCity()},
  noDelay:{g:'network',l:N_('admin.no_delay'),sw:1},
  cut:{g:'network',l:N_('admin.cut_cable'),view:'list',list:()=>admLinks(),pick:([v])=>admCut(S.links.find(l=>l.id===v),10)},
  blackout:{g:'network',l:N_('admin.black_out'),view:'list',list:()=>admCities(),pick:([v])=>admBreakCity(v,3)},
  sea:{g:'network',l:N_('admin.lose_sea'),view:'choice'},
  remove:{g:'network',l:N_('admin.remove_anything'),view:'list',
    list:()=>[...admLinks().map(([v,n])=>['l:'+v,n,tr('admin.a_cable')]),...(Object.keys(S.pops).length>1?admCities().map(([v,n])=>['c:'+v,n,tr('admin.a_city')]):[])],pick:([v])=>admRemove(v)},
  happy:{g:'customers',l:N_('admin.happy'),run:()=>{for(const b of S.biz){b.mood=100;b.warned=b.warn60=false;}}},
  stay:{g:'customers',l:N_('admin.stay'),sw:1},
  add:{g:'customers',l:N_('admin.add_customers'),view:'list',steps:3,
    list:p=>!p.length?ADM_KINDS.map(k=>[k,BIZ_T[k].l,fmtG(BIZ_T[k].opts[0])]):p.length===1?[1,5,25].map(n=>[String(n),String(n),'']):admCities(),
    pick:([k,n,c])=>admAddCustomers(k,+n,c)},
  yes:{g:'customers',l:N_('admin.everyone_yes'),sw:1},
  traffic:{g:'customers',l:N_('admin.double_traffic'),run:()=>admDoubleTraffic()},
  change:{g:'customers',l:N_('admin.change_customer'),view:'list',list:()=>admCustomers(S.biz),edit:1},
  merge:{g:'customers',l:N_('admin.merge'),view:'list',steps:2,
    list:([a])=>{const first=a&&S.biz.find(b=>b.id===a),L=S.biz.filter(admMergeable);return admCustomers(first?L.filter(b=>admSame(first,b)):L.filter(b=>L.some(o=>admSame(b,o))));},pick:([a,b])=>admMerge(a,b)},
  remCust:{g:'customers',l:N_('admin.remove_customer'),view:'list',list:()=>admCustomers(S.biz),pick:([v])=>{const b=S.biz.find(x=>x.id===v);if(!b)return false;S.biz=S.biz.filter(x=>x!==b);}},
  angry:{g:'customers',l:N_('admin.angry'),run:()=>{for(const b of S.biz)b.mood=Math.min(b.mood,20);}},
  love:{g:'partners',l:N_('admin.partners_love'),sw:1},
  linkAll:{g:'partners',l:N_('admin.link_all'),run:()=>admLinkAll()},
  disputes:{g:'partners',l:N_('admin.end_disputes'),run:()=>{const L=S.inc.filter(i=>i.type==='depeer');if(!L.length&&!(S.ev.depeer>S.day))return false;for(const i of L)clearInc(i);S.ev.depeer=0;}},
  unlock:{g:'company',l:N_('admin.unlock'),run:()=>{S.lvl=LEVELS.length;}},
  stage:{g:'company',l:N_('admin.set_stage'),view:'list',list:()=>LEVELS.map((L,i)=>[String(i+1),L.n,'']).filter(x=>+x[0]!==lvl()),pick:([v])=>{const n=Math.round(+v);if(!(n>=1&&n<=LEVELS.length))return false;S.lvl=n;}},
  goal:{g:'company',l:N_('admin.set_goal'),view:'list',list:()=>goals().filter(g=>S.done[g.id]===undefined).map(g=>[g.id,g.t,'']),pick:([v])=>{if(S.done[v]!==undefined||!goals().some(g=>g.id===v))return false;S.done[v]=S.day;}},
  rename:{g:'company',l:N_('admin.rename'),view:'text'},
  allYes:{g:'world',l:N_('admin.countries_yes'),sw:1},
  open:{g:'world',l:N_('admin.open_country'),run:()=>{S.cnLic={state:'ok'};for(const k of ['landban','gulf','runet','sanction'])delete S.ev[k];}},
  event:{g:'world',l:N_('admin.world_event'),view:'choice'},
  trace:{g:'see',l:N_('admin.follow_packet'),view:'list',list:()=>admCities(),show:([c])=>traceModal(c)},
  slow:{g:'see',l:N_('admin.why_slow'),look:()=>{const c=Object.keys(S.pops).find(c=>c!==S.home);traceModal(null,c&&'city:'+c);}},
  meteor:{g:'fun',l:N_('admin.meteor'),view:'list',list:()=>admCities(),pick:([v])=>{if(!S.pops[v])return false;admCuts(S.links.filter(l=>l.a===v||l.b===v),30);return admBreakCity(v,30);}},
  gold:{g:'fun',l:N_('admin.gold'),sw:1},
  rain:{g:'fun',l:N_('admin.rain'),run:()=>{S.cash+=1e8;}},
  dark:{g:'fun',l:N_('admin.internet_off'),run:()=>{for(const l of S.links)admCuts([l],1);for(const c in S.pops)S.pops[c].down=Math.max(S.pops[c].down||0,S.day+1);}},
  sharks:{g:'fun',l:N_('admin.sharks'),sw:1},
};
const ADM_STARS=['skipAll','billion','finish','happy','skipYear'];
// The choices of the tools that offer some: [key, label, what it does].
const ADM_CHOICES={
  price:[['half',N_('admin.price_half'),()=>{S.priceMul=0.5;}],['normal',N_('admin.price_normal'),()=>{S.priceMul=1;}],['double',N_('admin.price_double'),()=>{S.priceMul=2;}]],
  sea:['redsea','baltic'].map(k=>[k,k==='redsea'?N_('admin.sea_red'):N_('admin.sea_baltic'),()=>{const {us,hit}=seaHit(EV_SEAS[k]);if(!hit.length)return false;seaCut(us,30,k==='redsea'?N_('events.a_ship_drifting_without_power'):N_('events.a_cargo_ship_dragged_its_anchor'));}]),
  event:[['viral',N_('admin.event_series'),()=>{S.ev.viral=S.day+8;}],['golden',N_('admin.event_golden'),()=>{S.ev.golden=S.day+7;}],['grant',N_('admin.event_grant'),()=>{S.cash+=30000;}]],
};

const admLabel=id=>tr(ADM_TOOLS[id].l);
const admShow=(view,id)=>{UI.admView=view;UI.admTool=id;UI.admQ='';UI.admPicked=[];renderPage();};
// A tool that only shows something: nothing to take back, but the panel was used.
const admLook=fn=>{if(!S)return;S.adminUsed=true;save(true);fn();};
const admRun=(label,fn)=>{if(!admDo(label,fn)){answer(tr('admin.nothing_to_do'));return false;}answer(tr('admin.done',{what:esc(label)}),'good');return true;};
Object.assign(ACT,{
  adminOpen:()=>{if(!S)return;UI.admView='tools';UI.admQ='';UI.admAnswers=false;openPage('admin');},
  admTab:({v})=>{if(['tools','crises','undo'].includes(v)){UI.admAnswers=false;admShow(v);}},
  admGroup:({g})=>{if(ADM_GROUPS.some(x=>x[0]===g))admShow('group',g);},
  admTool:({id})=>{const t=ADM_TOOLS[id];if(!S||!t)return;
    if(t.view){admShow('ask',id);return;}
    if(t.days){admSkip(admLabel(id),t.days);return;}
    if(t.sw){const on=!adm(id);admDo((on?tr('admin.switched_on',{what:admLabel(id)}):tr('admin.switched_off',{what:admLabel(id)})),()=>admFlip(id,on));return;}
    if(t.look){admLook(t.look);return;}
    if(admRun(admLabel(id),t.run)&&id==='rain')for(const c in S.pops)floater(CITY[c].x,CITY[c].y-30,'+'+fmt$(1e8/Object.keys(S.pops).length),'#16A866');},
  admChoose:({id,k})=>{const c=(ADM_CHOICES[id]||[]).find(c=>c[0]===k);if(!c)return;if(!admDo(tr(c[1]),c[2]))answer(tr('admin.nothing_to_do'));else{answer(tr('admin.done',{what:esc(tr(c[1]))}),'good');admShow('tools');}},
  admValue:({id})=>{const el=$('admV');if(!el||!S)return;const v=el.value.trim();
    if(id==='rename'){const name=v.slice(0,24);if(!name)return;admDo(admLabel(id),()=>{S.name=name;});}
    else{const n=Number(v.replace(/[\s,$]/g,''));if(!v||!Number.isFinite(n))return;
      if(id==='cash')admDo(admLabel(id),()=>{S.cash=clamp(Math.round(n),-1e12,1e13);});else{admShow('tools');admSkip(trn('admin.jumped',Math.round(n)),n);return;}}
    admShow('tools');},
  admPick:({id,v})=>{const t=ADM_TOOLS[id];if(!S||!t||!t.list)return;
    // Only what the list offers at this step.
    const had=UI.admTool===id&&UI.admPicked||[];if(!t.list(had).some(x=>x[0]===v))return;const picked=[...had,v];
    if(t.edit){UI.admPicked=picked;UI.admView='edit';UI.admTool=id;UI.admQ='';UI.admEdit={mood:0,months:0};renderPage();return;}
    if(picked.length<(t.steps||1)){UI.admPicked=picked;UI.admQ='';renderPage();return;}
    if(t.show){admShow('tools');admLook(()=>t.show(picked));return;}
    if(admRun(admLabel(id),()=>t.pick(picked)))admShow('tools');},
  admMood:({v})=>{UI.admEdit.mood=UI.admEdit.mood===+v?0:+v;renderPage();},
  admMonths:({v})=>{UI.admEdit.months=+v;renderPage();},
  admChange:()=>{const id=(UI.admPicked||[])[0],n=$('admName'),p=$('admPrice');if(!S||!id||!n||!p)return;
    const price=p.value.trim()===''?NaN:Number(p.value.replace(/[\s,$]/g,'')),name=n.value,E=UI.admEdit;
    if(admRun(admLabel('change'),()=>admChange(id,name,price,E.mood,E.months)))admShow('tools');},
  admSkipCrisis:({id})=>{const i=S&&S.inc.find(x=>x.id===id);if(i)admDo(tr('admin.skipped',{what:plain(incTitle(i.type))}),()=>clearInc(i));},
  admSolveCrisis:({id})=>{const i=S&&S.inc.find(x=>x.id===id);if(i)admDo(tr('admin.solved',{what:plain(incTitle(i.type))}),()=>admSolve(i));},
  admFreeze:({id})=>{const i=S&&S.inc.find(x=>x.id===id);if(i)admDo((i.frozen?tr('admin.unfrozen',{what:plain(incTitle(i.type))}):tr('admin.frozen',{what:plain(incTitle(i.type))})),()=>{if(i.frozen)delete i.frozen;else i.frozen=true;});},
  admWorse:({id})=>{const i=S&&S.inc.find(x=>x.id===id);if(i)admDo(tr('admin.worsened',{what:plain(incTitle(i.type))}),()=>admWorse(i));},
  admUndo:({n}={})=>admUndo(Math.max(0,Math.round(+n||0))),
  admStop:()=>{if(UI.admBusy)UI.admBusy.stop=true;},
});
// What a save says about the switches, checked.
function admSanitize(s){
  const A=s.admin,out={};if(A&&typeof A==='object')for(const k of ADM_SWITCHES){const v=A[k];if(k==='mktHold'){if(v!==undefined&&num(v,0)>0)out[k]=clamp(num(v,1),0.01,10);}else if(v)out[k]=true;}
  if(Object.keys(out).length)s.admin=out;else delete s.admin;
  for(const i of s.inc)if(i.frozen!==undefined){if(i.frozen)i.frozen=true;else delete i.frozen;}}
