/* ---------- where a message goes ---------- */
/* Nothing opens over the map by itself. Whatever the game has to say goes to exactly one of these: the answer on the
   button that was clicked (answer), a small mark on the map (mark), the diary (diary), The Daily Packet (paper), the
   desk (worked out from the game as it is, 30-desk.js) or the one banner for a huge crisis. */

// Where the last click was, for the answer: its button may be gone by the time the action has run. The answer before
// goes as the pointer goes down, not on the click: a tap on the map is answered before its click arrives.
let tapAt=null;
function tapNote(e){const t=e.target.closest?e.target:document.body,b=t.closest('[data-act]'),r=b&&b.getBoundingClientRect(),el=$('answer');if(el)el.hidden=true;
  tapAt=r&&r.width?{x:r.left+r.width/2,y:r.bottom,top:r.top}:{x:e.clientX,y:e.clientY,top:e.clientY};}
const inAnswer=e=>!!(e.target.closest&&e.target.closest('#answer'));
document.addEventListener('pointerdown',e=>{if(!inAnswer(e))tapNote(e);},true);
// A click on the answer's own button, and one from the keyboard (no pointer went down for it).
document.addEventListener('click',e=>{if(inAnswer(e)?e.target.closest('[data-act]'):!e.detail)tapNote(e);},true);
// How long it stays; one with a button stays long enough to press it, and as long as the pointer is on it.
const ANSWER_MS=4000,ANSWER_BAD_MS=7000,ANSWER_BTN_MS=12000;
function answer(html,kind='',actions=[]){
  const el=$('answer');if(!el)return;const A=actions||[],ms=A.length?ANSWER_BTN_MS:kind==='bad'?ANSWER_BAD_MS:ANSWER_MS;
  const stay=()=>{clearTimeout(el._t);el._t=setTimeout(()=>{el.hidden=true;},ms);};
  el.className=(kind||'')+(A.length?' act':'');el.innerHTML=html+(A.length?`<div class="btns">${A.map(a=>btn(a.l,a.act,a.args,'sm')).join('')}</div>`:'');el.hidden=false;
  el.onmouseenter=A.length?()=>clearTimeout(el._t):null;el.onmouseleave=A.length?stay:null;
  const at=tapAt||{x:innerWidth/2,y:innerHeight-90,top:innerHeight-90},w=el.offsetWidth||0,h=el.offsetHeight||0;
  el.style.left=Math.max(8,Math.min(innerWidth-w-8,at.x-w/2))+'px';
  el.style.top=(at.y+8+h<innerHeight?at.y+8:Math.max(8,at.top-h-8))+'px';
  stay();}

// A headline that ends without a mark gets its full stop before the line break goes.
const plain=html=>String(html).replace(/([^.!?:>\s])((?:<\/b>)?)<br\s*\/?>/g,'$1.$2 ').replace(/<br\s*\/?>/g,' ').replace(/<[^>]*>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const monthOf=d=>{const c=cal(d);return c.y*12+c.m;};

/* The diary: what was handled, counted by group for each month, with a few lines worth reading again. */
const DIARY_GROUPS={repair:N_('diary.repair'),customer:N_('diary.customer'),renewed:N_('diary.renewed'),left:N_('diary.left'),money:N_('diary.money'),fine:N_('diary.fine'),
  staff:N_('diary.staff'),goal:N_('diary.goal'),event:N_('diary.event'),build:N_('diary.build'),partner:N_('diary.partner')};
const DIARY_MONTHS=24,DIARY_LINES=12,DIARY_LINED=['goal','left','fine','money','event','customer','build','staff'];
// n: how many of them one line stands for.
const diaryMonth=()=>{const k=monthOf(S.day),D=S.diary=S.diary||[];if(!D[0]||D[0].k!==k){D.unshift({k,n:{},l:[]});if(D.length>DIARY_MONTHS)D.length=DIARY_MONTHS;}return D[0];};
// A customer left: how many this month, what they paid and why, for the desk.
function lostNote(b,why){if(!S)return;const m=diaryMonth(),L=m.lost||(m.lost={n:0,mo:0,why:{}});L.n++;L.mo+=bizMo(b);L.why[why]=(L.why[why]||0)+1;}
function diary(group,html,n){
  if(!S||!own(DIARY_GROUPS,group))return;const m=diaryMonth();
  m.n[group]=(m.n[group]||0)+(typeof n==='number'&&n>0?n:1);
  if(html!==undefined&&DIARY_LINED.includes(group)){m.l.unshift({d:S.day,g:group,t:plain(html).slice(0,240)});if(m.l.length>DIARY_LINES)m.l.length=DIARY_LINES;}}

/* The Daily Packet: jokes and world news. */
const NEWS_KEEP=30;
// A story that speaks of the Deals tab carries the button that opens it.
const NEWS_GO=['deals','conf'];
const newsGo=a=>{const x=a&&a[0];return !x?null:x.act==='dealsFold'&&x.args&&x.args.k==='conf'?'conf':x.act==='leftTab'&&x.args&&x.args.t==='deals'?'deals':null;};
function paper(html,kind,actions){if(!S)return;const t=plain(html).slice(0,300),N=S.news=S.news||[],go=newsGo(actions);if(!t||(N[0]&&N[0].t===t))return;N.unshift({d:S.day,t,...(go?{go}:{})});if(N.length>NEWS_KEEP)N.length=NEWS_KEEP;}

/* Marks: something about a place. One for each thing at a place, for a month. */
const MARK_DAYS=30,MARK_KEEP=60,MARK_AT=['city','link','cust'];
// What a message is about, from the button it came with: the same place its own button would take you.
function openOf(actions){for(const a of actions||[]){const g=a.args||{};
  if(a.act==='focusCity'&&isCity(g.city))return {a:'city',v:g.city};if(a.act==='selLink'&&g.id)return {a:'link',v:String(g.id)};
  if(a.act==='custGo'&&g.id)return {a:'cust',v:String(g.id)};}return null;}
// Otherwise from the text: a link between two of your cities it names, or the first of your cities it names.
function openFromText(t){const cs=Object.keys(S.pops).map(c=>[c,t.indexOf(CITY[c].name)]).filter(([,i])=>i>=0).sort((a,b)=>a[1]-b[1]).map(([c])=>c);
  if(cs.length>=2){const l=S.links.find(l=>(l.a===cs[0]&&l.b===cs[1])||(l.a===cs[1]&&l.b===cs[0]));if(l)return {a:'link',v:l.id};}return cs.length?{a:'city',v:cs[0]}:null;}
// An incident points at a link, a trench, a city, or a port in a city.
function incOpen(i){const r=i&&i.ref;if(typeof r!=='string')return null;const l=S.links.find(l=>l.id===r||cutHits(l,r));if(l)return {a:'link',v:l.id};
  if(isCity(r))return {a:'city',v:r};const x=S.transit.find(t=>t.id===r)||S.pni.find(t=>t.id===r);if(x)return {a:'city',v:x.city};if(isIx(r)&&isCity(ixCity(r)))return {a:'city',v:ixCity(r)};return null;}
function mark(html,kind='',actions=[],open=null){
  if(!S)return;const t=plain(html).slice(0,240),o=open||openOf(actions)||openFromText(t);
  // Without a place on the map (a network wide notice) it is only news.
  if(!o||!MARK_AT.includes(o.a)){paper(html);return;}
  const key=t.replace(/[\d.,]+/g,'#').slice(0,60),M=(S.marks||[]).filter(m=>!(m.a===o.a&&m.v===o.v&&m.t.replace(/[\d.,]+/g,'#').slice(0,60)===key));
  M.unshift({a:o.a,v:o.v,d:S.day,k:kind==='bad'?'bad':kind==='warn'?'warn':'good',t});if(M.length>MARK_KEEP)M.length=MARK_KEEP;S.marks=M;}
const marksLive=()=>(S&&S.marks||[]).filter(m=>S.day-m.d<MARK_DAYS);
// Where a mark sits, in map coordinates: the city, halfway along the link, or the customer's city.
function markXY(m){
  if(m.a==='city'){const c=CITY[m.v];return c&&S.pops[m.v]?[c.x,c.y]:null;}
  if(m.a==='cust'){const b=S.biz.find(x=>x.id===m.v),c=b&&CITY[b.city];return c?[c.x,c.y]:null;}
  const l=S.links.find(x=>x.id===m.v);if(!l)return null;const g=linkGeom(l);return polyAt(g.pts,g.cum,0.5);}
/* The notes of the place whose panel is open. Opening it takes its marks off the map; they stay on the panel until
   another place is opened. */
const PANEL_NOTES=6;
function panelNotes(){
  const s=UI.sel,at=s&&(s.type==='city'||s.type==='link')?s.type+':'+s.id:'';
  if(UI.noteAt!==at||UI.noteS!==S){UI.noteAt=at;UI.noteS=S;UI.notes=[];}
  if(!at)return '';
  const M=marksLive().filter(m=>m.a===s.type&&m.v===s.id||s.type==='city'&&m.a==='cust'&&S.biz.some(b=>b.id===m.v&&b.city===s.id));
  if(M.length){UI.notes=M.concat(UI.notes).slice(0,PANEL_NOTES);S.marks=S.marks.filter(m=>!M.includes(m));}
  return UI.notes.length?`<div class="marknotes">${UI.notes.map(m=>`<p class="marknote ${m.k}">${esc(m.t)}<span class="meta"> ${dateStr(m.d)}</span></p>`).join('')}</div>`:'';}

/* The one banner, for a huge crisis. It stays at the top until it is closed or a week is over; the clock slows to 1×. */
const BANNER_DAYS=7;
function banner(html,kind,actions,open){
  if(!S)return;const o=open||openOf(actions);S.huge={d:S.day,t:plain(html).slice(0,240),...(o&&MARK_AT.includes(o.a)?{a:o.a,v:o.v}:{})};
  if(UI.speed>1)setSpeed(1);sfx('alert');renderMega();}
function renderMega(){
  const el=$('mega');if(!el)return;const h=!S||!UI.started?null:S.lost?{t:tr('banner.bankrupt'),lost:1}:S.huge&&S.day-S.huge.d<BANNER_DAYS?S.huge:null;
  el.hidden=!h;if(!h)return;
  const html=`<span class="bt">${esc(h.t)}</span>${h.lost?btn(tr('banner.see_why'),'loseOpen',{},'sm'):(h.a?btn(tr('common.show_me'),'hugeShow',{},'sm'):'')+btn(tr('common.close'),'hugeClose',{},'sm ghost')}`;
  if(el._h!==html){el._h=html;el.innerHTML=html;}}

// What a save says about all of this, checked: only known shapes, short plain text, days in range.
function msgSanitize(s){
  delete s.log; // the old notification list
  const day=v=>Math.round(clamp(num(v,0),0,1e7)),obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),list=v=>Array.isArray(v)?v.filter(obj):[];
  const at=m=>MARK_AT.includes(m.a)&&typeof m.v==='string'&&m.v.length<=64&&(m.a!=='city'||isCity(m.v));
  const money=v=>Math.max(0,Math.round(num(v,0))),lost=L=>({n:day(L.n),mo:money(L.mo),why:Object.fromEntries(Object.keys(CL_WHY).filter(k=>obj(L.why)&&L.why[k]!==undefined).map(k=>[k,day(L.why[k])]))});
  s.diary=list(s.diary).slice(0,DIARY_MONTHS).map(m=>({k:day(m.k),...(obj(m.lost)?{lost:lost(m.lost)}:{}),n:Object.fromEntries(Object.keys(DIARY_GROUPS).filter(g=>obj(m.n)&&m.n[g]!==undefined).map(g=>[g,day(m.n[g])])),
    l:list(m.l).filter(x=>own(DIARY_GROUPS,x.g)&&typeof x.t==='string').slice(0,DIARY_LINES).map(x=>({d:day(x.d),g:x.g,t:x.t.slice(0,240)}))}));
  s.news=list(s.news).filter(x=>typeof x.t==='string').slice(0,NEWS_KEEP).map(x=>({d:day(x.d),t:x.t.slice(0,300),...(NEWS_GO.includes(x.go)?{go:x.go}:{})}));
  s.marks=list(s.marks).filter(m=>at(m)&&typeof m.t==='string').slice(0,MARK_KEEP).map(m=>({a:m.a,v:m.v,d:day(m.d),k:['bad','warn','good'].includes(m.k)?m.k:'good',t:m.t.slice(0,240)}));
  if(obj(s.huge)&&typeof s.huge.t==='string')s.huge={d:day(s.huge.d),t:s.huge.t.slice(0,240),...(at(s.huge)?{a:s.huge.a,v:s.huge.v}:{})};else delete s.huge;
  for(const k of ['later','deskSeen'])s[k]=Object.fromEntries(Object.entries(obj(s[k])?s[k]:{}).filter(([id])=>/^[\w:.-]{1,80}$/.test(id)).slice(-200).map(([id,d])=>[id,day(d)]));
  if(s.adminUsed)s.adminUsed=true;else delete s.adminUsed;}

/* A click in flight is void when what lies under it changed (#44). */
const markLayer=()=>{UI.layerAt=performance.now();};
// Which layers are open: when that changes (a sheet, a page, the dashboard, a selection), taps in flight are void.
function checkLayer(){const q=id=>{const e=$(id);return e?(e.hidden?0:1):0;},sig=[q('modal'),q('dash'),q('page'),UI.page||'',UI.leftOpen?1:0,UI.left||'',UI.sel?UI.sel.type+UI.sel.id:'',UI.tab||''].join('|');if(sig!==UI._layer){UI._layer=sig;markLayer();}}
