/* A menu of line systems, one per fiber pair (Real optics, #537). Changing a lit
   pair's line system is a migration: hitless where its channels fit on the fiber's other pairs (the team moves them
   first), and a ROADMaster grows into C+L in place; otherwise that pair's channels are dark for a night. With customers'
   waves on the fiber, that night is booked MNT_NOTICE days ahead (l.mnt) and each of them gets a day's credit. */
const MNT_NOTICE=7;
const sysPOf=l=>l.sysP||(l.sysP=Array.from({length:l.own&&!l.sub?Math.max(1,l.pairs|0):1},()=>l.sys));
// Customers whose waves ride the fiber's spectrum. Dark pairs sold whole ride other glass, so they never hold it up (#537).
// Managed waves sold on an express path (39-optical-grid.js) ride it too when their wave passes through this fiber.
const mntRiders=l=>{const x=new Set();for(const k of lpsOn(l))if(k.x.sold)x.add(k.x.sold);return S.biz.filter(b=>b.link===l.id&&(b.type==='wwave'||b.type==='mwave')||x.has(b.id));};
// What moving pair p onto line system y does: 'grow' (C into C+L in place), 'move' (whatever it carries fits on the other
// pairs, so it moves there first, or it carries nothing), or 'night' (its channels are dark until tomorrow).
function migPlan(l,p,y){if(l.ready>S.day)return 'move';if(pSys(l,p)==='roadm'&&y==='cl')return 'grow';
  const k=sysPack(l,p,sysPOf(l));let room=0;for(const q of k.P)room+=q.room;return !k.lost&&!k.xd.length&&room>=soldGhz(l)?'move':'night';}
// Why pair p (p equal to the pairs lit: a new one) cannot run y; '' when it can.
function pairSysWhy(l,p,y){const Y=DF_SYS[y];return tr('line_systems.not_on_this_fiber');}
// What it costs: a new pair's ROADM and amplifiers, or the new line system on a lit pair (and the amplifiers it adds).
const pairSysCost=(l,p,y)=>p>=pN(l)?pairCost(l,y):sysCost(y)+(l.own&&!l.sub?Math.max(0,sysHx(y)-sysHx(pSys(l,p)))*ampCount(l.km)*ampUp(true):0);
// One line system per fiber (no Real optics, or subsea): the swap to `to`, paid for. Under construction it simply
// goes in; with customers' waves on it the night is booked MNT_NOTICE days ahead, as for a pair (#537); otherwise every
// channel is dark until tomorrow. 'move', 'book' or 'night'.
function sysUpSet(l,to){if(l.ready>S.day){l.sys=to;return 'move';}if(mntRiders(l).length){l.mnt={p:0,y:to,day:S.day+MNT_NOTICE};return 'book';}
  l.sys=to;l.eqDown=S.day+1;return 'night';}
// Its night: the fiber is dark until tomorrow, but the customers were told, so it is no outage to them (l.mntDn,
// fiberOk()); each gets a day's credit. Gone if the fiber has moved on meanwhile.
function mntDayOne(l,m,d){if(l.kind!=='df'||!DF_SYS[m.y]||sysNext(l)!==m.y)return;const rs=mntRiders(l);l.sys=m.y;
  l.eqDown=Math.max(l.eqDown|0,d+1);l.mntDn=d+1;const c=rs.reduce((a,b)=>a+Math.round((b.rate||0)/30),0);S.cash-=c;
  ntc('build',trn('line_systems.fiber_maintenance_night',rs.length,{a:CITY[l.a].name,b:CITY[l.b].name,sys:DF_SYS[m.y].n,price:fmt$(c)}),'warn',[{l:tr('common.open'),act:'selLink',args:{id:l.id}}]);}
// The booked nights come round: moved without a hit if room has turned up since, else the night with a day's credit each.
// Checked again first: one that no longer fits (more lit since it was booked) is called off, its price paid back.
function mntDay(d){for(const l of S.links){const m=l.mnt;if(!m||m.day>d)continue;delete l.mnt;{mntDayOne(l,m,d);continue;}if(l.kind!=='df'||!(m.p<pN(l))||!DF_SYS[m.y])continue;
  const A=CITY[l.a].name,B=CITY[l.b].name,why=pairSysWhy(l,m.p,m.y);
  if(why){const c=pairSysCost(l,m.p,m.y);S.cash+=c;ntc('build',tr('line_systems.migration_called_off',{a:A,b:B,p:m.p+1,sys:DF_SYS[m.y].n,why,price:fmt$(c)}),'warn',[{l:tr('common.open'),act:'selLink',args:{id:l.id}}]);continue;}
  const plan=migPlan(l,m.p,m.y),rs=mntRiders(l);sysPOf(l)[m.p]=m.y;if(!m.p)l.sys=m.y;LPV++;
  if(plan!=='night'){ntc('build',tr('line_systems.migrated_without_a_hit',{a:A,b:B,n:m.p+1,sys:DF_SYS[m.y].n}),'good');continue;}
  l.pDown={p:m.p,until:d+1,mnt:1};const c=rs.reduce((a,b)=>a+Math.round((b.rate||0)/30),0);S.cash-=c;
  ntc('build',trn('line_systems.maintenance_night_tonight',rs.length,{a:A,b:B,p:m.p+1,sys:DF_SYS[m.y].n,price:fmt$(c)}),'warn',[{l:tr('common.open'),act:'selLink',args:{id:l.id}}]);}}
