/* ---------- actions of the desk, its pages and the banner ---------- */
// Something from the desk that shows a place on the map: the page goes away first.
const deskToMap=(act,args)=>{closePage();if(typeof ACT[act]==='function')ACT[act](args);};
Object.assign(ACT,{
  deskOpen:()=>{if(S){UI.deskFrom=0;openPage('desk');}},
  deskMore:({from})=>{UI.deskFrom=Math.max(0,from|0);renderPage();},
  diaryOpen:()=>{if(S)openPage('diary');},
  paperOpen:()=>{if(S)openPage('paper');},
  pageClose:()=>closePage(),
  deskGo:({act,args})=>{if(S&&['custGo','selLink','focusCity','ddosOpen'].includes(act))deskToMap(act,args||{});},
  // Put away for good (until the same thing happens anew under a new key).
  deskPut:({key})=>{if(!S)return;(S.deskSeen||(S.deskSeen={}))[key]=S.day;after();},
  // The days are the item's own, worked out again here. A deadline put off gets its two minutes anew when it is back.
  deskLater:({key})=>{const i=S&&deskItems().find(x=>x.key===key),n=i?laterDays(i):0;if(!(n>=1))return;(S.later||(S.later={}))[key]=S.day+n;if(UI.deskTime)UI.deskTime.delete(key);after();},
  deskWin:({w})=>{if(!S)return;const key='win:'+(w==='baron'?'baron':'t1');(S.deskSeen||(S.deskSeen={}))[key]=S.day;after();if(w==='baron')showBaronWin();else showWin();},
  // What an unhappy customer's requirements ask for, bought at the price the button showed.
  deskFix:({id,cost})=>{const b=S&&S.biz.find(x=>x.id===id),q=reqFix(b);if(!b||!q)return;
    if(q.cost!==+cost){answer(tr('utilities.quote_changed'),'bad');after();return;}
    if(S.cash<q.cost){answer(tr('interface.not_enough_cash_wait_for_revenue'),'bad');return;}
    opsQuiet(()=>{for(const x of q.items){if(x.k==='gen')ACT.addGen({city:x.city});else if(x.k==='metro')ACT.addSite({city:x.city});else ACT.addRouter({city:x.city});}});
    answer(esc(tr('req_fix.bought',{list:q.items.map(x=>tr(REQ_FIX_L[x.k],{city:CITY[x.city].name})).join(', '),cost:fmt$(q.cost)})),'good');after();},
  // The same for a crowd of them, and the wave upgrades: only at the price the button showed.
  deskFixAll:({ids,cost})=>{if(!S||!Array.isArray(ids))return;const L=ids.map(id=>S.biz.find(x=>x.id===id)).filter(Boolean),Q=L.map(b=>[b,reqFix(b)]).filter(x=>x[1]),sum=Q.reduce((a,x)=>a+x[1].cost,0);
    if(!Q.length||sum!==+cost){answer(tr('utilities.quote_changed'),'bad');after();return;}
    for(const [b,q] of Q)ACT.deskFix({id:b.id,cost:(reqFix(b)||q).cost});answer(trn('desk.fixed_n',Q.length,{cost:fmt$(sum)}),'good');after();},
  deskUpgrade:({ids,cost})=>{if(!S||!Array.isArray(ids))return;const U=ids.map(id=>waveUp(S.links.find(l=>l.id===id))).filter(Boolean),sum=U.reduce((a,u)=>a+u.cost,0);
    if(!U.length||sum!==+cost){answer(tr('utilities.quote_changed'),'bad');after();return;}
    if(S.cash<sum){answer(tr('interface.not_enough_cash_wait_for_revenue'),'bad');return;}
    const before=U.map(u=>S.links.find(l=>l.id===u.id).tier);opsQuiet(()=>{for(const u of U)ACT.upLink({id:u.id,tier:u.tier});});
    const n=U.filter((u,i)=>S.links.find(l=>l.id===u.id).tier!==before[i]).length;answer(trn('desk.upgraded_n',n),n?'good':'bad');after();},
  deskLinks:()=>{if(!S)return;closePage();UI.dtab='links';UI.infraHot={...UI.infraHot,links:'hot'};listReset('links');$('dash').hidden=false;renderDash();winIn($('dashCard'));},
  deskNews:({go})=>{if(!S)return;closePage();$('dash').hidden=true;if(go==='conf')ACT.dealsFold({k:'conf',o:1});else ACT.leftTab({t:'deals'});},
  deskTut:()=>{closePage();UI.leftOpen=true;renderAll();},
  deskCharter:()=>charterAsk(),
  deskErrOk:()=>{UI.tickErr=false;renderHUD();renderPage();},
  deskOptOut:({city,n})=>{if(!S||!S.dk)return;UI.confirm='dk'+city+n;ACT.dkOptOut({city,n});renderPage();},
  deskBuild:()=>{if(!optxOn()||!S.optx.prop[0])return;ACT.optxBuild({i:0});closeModal();},
  hugeShow:()=>{const h=S&&S.huge;if(!h||!h.a)return;if(h.a==='city'&&isCity(h.v))deskToMap('focusCity',{city:h.v});else if(h.a==='link')deskToMap('selLink',{id:h.v});else if(h.a==='cust')deskToMap('custGo',{id:h.v});},
  hugeClose:()=>{if(!S)return;delete S.huge;renderMega();save();},
  loseOpen:()=>{if(S&&S.lost)showLose();},
});
