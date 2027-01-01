/* ---------- the optical grid (Real optics) ----------
   A ROADM at a POP joins one fiber's line system to another's, so an express wave runs from city to city on glass alone:
   one optic end to end, its width of spectrum on every span, router ports only at its two ends. S.lps holds them
   ({id, a, b, path: fiber ids from a to b, o: the optic, regen: cities with an OEO regen card, sold?: the managed-wave
   customer it was sold to}); S.roadm[city] = {d: degree cards, s: 1 for an optical site (a hut and a ROADM, no router),
   f: a degree card dead until that day}. Rainbow-in-a-Box and Metro Gnome are terminals: an express wave rides a pair
   of any other line system. Spans are the fibers' own cut units (trench, cable segment, own-system segment), so cuts,
   diversity and repairs see them unchanged. */
const OS_MO=600;
const rdmOf=c=>S&&S.roadm&&S.roadm[c]||null,osOn=c=>!!(rdmOf(c)||{}).s,osOnly=c=>osOn(c)&&!S.pops[c],rdmNode=c=>!!S.pops[c]||osOn(c),rdmFail=c=>(rdmOf(c)||{}).f>S.day,osMo=c=>Math.round(OS_MO*colo(c)),lpSysOk=y=>!!DF_SYS[y]&&y!=='lite'&&y!=='metro';
// A fiber that ends at an optical site: nothing is handed over there, so nothing on it is sold (37-fiber-market.js).
const osEnd=l=>osOnly(l.a)||osOnly(l.b),osNoSale=l=>tr('optical_grid.no_sale_at_site',{city:CITY[osOnly(l.a)?l.a:l.b].name});
// The line system an express wave of width w rides on fiber l: the first pair whose system is a ROADM passing it.
function lpRide(l,w){for(const y of l.sysP||[l.sys])if(lpSysOk(y)&&(DF_SYS[y].wmax||Infinity)>=w)return y;return null;}
/* The express waves as links, and what each fiber carries of them, kept while S.lps, S.links and LPV are the same
   (an action that changes an express wave bumps LPV). f: fiber id -> its express waves; ghz: fiber id -> their width;
   thru: city -> fiber id -> waves passing through there (the ROADM's degrees in use); ends: city -> routed waves ending
   there; rt: the routed ones (not sold), the links compute() adds to S.links. */
let LPV=0,LPX=null;
function lpIx(){const s=S,L=s.lps||[];if(LPX&&LPX.s===s&&LPX.L===L&&LPX.n===L.length&&LPX.v===LPV&&LPX.ls===s.links&&LPX.ln===s.links.length)return LPX;
  const ids=new Map();for(const l of s.links)if(l.kind==='df')ids.set(l.id,l);
  const X={s,L,n:L.length,v:LPV,ls:s.links,ln:s.links.length,all:[],rt:[],f:new Map(),ghz:new Map(),thru:new Map(),ends:new Map(),by:new Map()},put=(m,k,v)=>{const a=m.get(k);a?a.push(v):m.set(k,[v]);};
  for(const x of L){const fs=x.path.map(id=>ids.get(id));if(!OPT[x.o]||fs.some(f=>!f))continue;const cs=[x.a];let c=x.a,km=0;
    for(const f of fs){c=f.a===c?f.b:f.a;cs.push(c);km+=f.km;}
    const k={id:'lp:'+x.id,kind:'lp',a:x.a,b:x.b,km,x,fs,cs,u:null};X.all.push(k);X.by.set(x.id,k);const w=OPT[x.o].ghz;
    for(let i=0;i<fs.length;i++){const f=fs[i];put(X.f,f.id,k);X.ghz.set(f.id,(X.ghz.get(f.id)||0)+w);
      if(i){const t=X.thru.get(cs[i])||X.thru.set(cs[i],new Map()).get(cs[i]);for(const g of [fs[i-1],f])t.set(g.id,(t.get(g.id)||0)+1);}}
    if(!x.sold){X.rt.push(k);put(X.ends,x.a,k);put(X.ends,x.b,k);}}
  return LPX=X;}
const lpOn=()=>!!(S&&S.lps&&S.lps.length),lpGhzOn=l=>lpOn()?lpIx().ghz.get(l.id)||0:0,lpsOn=l=>lpOn()&&lpIx().f.get(l.id)||[];
// What routing sees: your links and the express waves you did not sell.
const lpAll=()=>lpOn()?S.links.concat(lpIx().rt):S.links;
// The same, as a hop: an optical site has no router, so a fiber ending there is no hop (compute() has no node there).
function lpHops(){const L=lpAll(),r=S.roadm;if(!r)return L;for(const c in r)if(osOnly(c))return L.filter(l=>!osOnly(l.a)&&!osOnly(l.b));return L;}
/* An express wave's segments, end to end and between regens: land and sea km (sea reaches SUB_REACH as far), each
   span's line-system reach factor (rx), and alien or not. Vendors at a junction: the first segment is lit by the optic itself,
   one past a regen by a card of its first line's vendor; a span on another vendor's line is alien (Proposal 6), open
   line systems and ZR+ pluggables never. A fiber's own regen sites (l.regen) cut it into equal optical spans, as they do
   for the optics lit on it (spanKm()), so the wave regenerates there too (#560). */
const lpCut=f=>{const n=(f.regen|0)+1;return n>1?Array.from({length:n},()=>({...f,km:spanKm(f)})):[f];};
function lpSegs(o,fs,cs,regen){const O=OPT[o],w=O.ghz,rg=new Set(regen||[]),out=[];let s=null;
  for(let i=0;i<fs.length;i++){const f=fs[i],Y=DF_SYS[lpRide(f,w)||f.sys],P=lpCut(f);
    for(let j=0;j<P.length;j++){if(!s||j||rg.has(cs[i])){s={fs:[],rx:[],al:false,v:s?null:O.open?null:O.v,card:!!s};out.push(s);}
      s.fs.push(P[j]);s.rx.push(Y.reachX||1);
      if(s.card&&!s.v&&!Y.open)s.v=Y.v;if(s.v&&!Y.open&&!O.open&&Y.v!==s.v)s.al=true;}}
  return out;}
// How much of one mode's reach spans take: each at its own reach (modeReach(): sea and its cable's upgrades).
// rx: each span's line-system reach factor (Raman's +25% on its own spans only, Triple Band's -10% on its own).
const lpUse=(o,g,r,fs,rx)=>{let u=0;for(let i=0;i<fs.length;i++)u+=fs[i].km/(modeReach(o,g,r,fs[i])*(rx?rx[i]:1));return u;};
// The rate one segment runs at: the best mode whose reach covers it.
const lpSegG=(o,s)=>{const x=s.al?ALIEN_X:1;for(const [g,r] of rchModes(o,true))if(lpUse(o,g,r,s.fs,s.rx)<=x+1e-9)return g;return 0;};
// Its running rate: the slowest segment's.
function lpRateOf(o,fs,cs,regen){let g=Infinity;for(const s of lpSegs(o,fs,cs,regen))g=Math.min(g,lpSegG(o,s));return g===Infinity?0:g;}
const lpRate=k=>lpRateOf(k.x.o,k.fs,k.cs,k.x.regen);
// What one more regen site on fiber l pays in cards: one for each optic lit on it and each express wave through it.
const rgCards=l=>Math.round(((l.ch||[]).reduce((a,c)=>a+optCost(c),0)+lpsOn(l).reduce((a,k)=>a+optCost(k.x.o),0))*REGEN_CH);
// Whether an express wave through l would go dark with n regen sites on it.
const lpRgDark=(l,n)=>lpsOn(l).some(k=>!lpRateOf(k.x.o,k.fs.map(f=>f===l?{...l,regen:n}:f),k.cs,k.x.regen));
// Down: a span cut, building or with its amplifiers out, a border shut, a ROADM on the way gone or with a dead card, or
// the pair it rides dark (a migration night, a Raman connector) with no room for it on another ROADM pair (sysPack()).
function lpDown(k){for(const f of k.fs)if(f.cut>S.day||f.ready>S.day||f.eqDown>S.day||borderShut(f)||pDown(f)>=0&&sysPack(f).xd.some(z=>z.x.id===k.x.id))return true;
  for(let i=1;i<k.cs.length-1;i++)if(!rdmNode(k.cs[i])||rdmFail(k.cs[i]))return true;return false;}
// Latency (Proposal 10): the spans' glass; routing adds its 0.05 ms per hop only at the ends, where a router handles it.
const lpLat=k=>{let t=0;for(const f of k.fs)t+=linkLat(f);return t;};
// Its cut units: every span's (shared array kept on the link).
const lpUnits=k=>k.u||(k.u=[...new Set(k.fs.flatMap(f=>linkUnits(f)))]);
// Router ports at one end: a pluggable is one, a transponder hands over its running rate. A sold wave takes none.
const lpPorts=(k,c,g)=>{const p=S.pops[c];if(!p||k.x.sold)return 0;return OPT[k.x.o].sys!=='roadm'?1:Math.max(1,Math.ceil(lpRate(k)/portG(g===undefined?(p.rgen||0):g)-1e-9));};
const lpPortsAt=(c,g)=>{let u=0;for(const k of lpIx().ends.get(c)||[])u+=lpPorts(k,c,g)*(k.a===k.b?2:1);return u;};
// Optical sites a month (computeMoney()).
const osMoAll=()=>{let m=0;for(const c in S.roadm||{})if(S.roadm[c].s)m+=osMo(c);return m;};
// Drop the express waves whose fibers, ROADMs or buyer are gone (a fiber handed back, a POP or site closed, a contract
// ended); their optics go back on the spares shelf.
function lpPrune(){if(!lpOn())return;const X=lpIx(),biz=new Set(S.biz.map(b=>b.id)),keep=[];
  for(const x of S.lps){const k=X.by.get(x.id);const ok=k&&k.cs.slice(1,-1).every(rdmNode)&&(x.sold?biz.has(x.sold):!!S.pops[x.a]&&!!S.pops[x.b]);
    if(ok)keep.push(x);else{S.spares=S.spares||{};S.spares[x.o]=(S.spares[x.o]||0)+1+(x.regen||[]).length;}}
  if(keep.length!==S.lps.length){S.lps=keep;LPV++;
    // A managed wave sold on one that is gone has nothing to ride: its customer ends with it, as lpSanitize() does on load.
    const has=new Set(keep.map(x=>x.id)),n=S.biz.length;S.biz=S.biz.filter(b=>b.lp===undefined||has.has(b.lp)||b.type!=='mwave'||b.link);if(S.biz.length!==n)CM_V++;}}
/* ---------- the map ---------- */
// Thin lines along each express wave's spans, over the fibers; the one selected with the selection's halo, as #530
// lights a route's segments. Optical sites: a small diamond under the city.
const LP_GI=new WeakMap();
function lpDraw(ML,ks,sc,far){if(!lpOn())return;let M=LP_GI.get(ML);if(!M){M=new Map();ML.LG.forEach((g,i)=>{for(const l of g)M.set(l.id,i);});LP_GI.set(ML,M);}
  const sel=UI.sel&&UI.sel.type==='lp'?UI.sel.id:null,X=lpIx();
  for(const k of X.all){const on=k.x.id===sel,dn=lpDown(k);for(const f of k.fs){const gi=M.get(f.id);if(gi===undefined)continue;const gm=ML.GM[gi],P=gm.pts,w=(ML.looks[gi].w0||3)*sc*(far?0.5:1);
    for(const q of ks){ctx.beginPath();for(let i=0;i<P.length;i++){const s=toS(P[i][0],P[i][1],q);i?ctx.lineTo(s[0],s[1]):ctx.moveTo(s[0],s[1]);}ctx.lineCap='round';ctx.lineJoin='round';
      if(on){ctx.strokeStyle='rgba(255,79,154,.35)';ctx.lineWidth=w+14;ctx.stroke();}
      ctx.strokeStyle=dn?'#FF4D5E':k.x.sold?'#16A866':'#7B61FF';ctx.lineWidth=on?2.5:1.5;ctx.setLineDash(dn?[3,4]:[8,5]);ctx.stroke();ctx.setLineDash([]);}}}}
function lpDrawSites(ks){if(!S.roadm)return;for(const c in S.roadm){if(!S.roadm[c].s||S.pops[c])continue;const C=CITY[c];
  for(const k of ks){const q=toS(C.x,C.y,k);if(q[0]<-10||q[0]>CW+10||q[1]<-10||q[1]>CH+10)continue;ctx.beginPath();buPath(ctx,q,6);ctx.fillStyle=rdmFail(c)?'#FF4D5E':'#7B61FF';ctx.strokeStyle='#1E2640';ctx.lineWidth=1.5;ctx.fill();ctx.stroke();}}}
// "Frankfurt → Munich → Vienna": the path, as the NOC and the panels name it.
const lpPathName=k=>k.cs.map(c=>CITY[c].name).join(' → ');
