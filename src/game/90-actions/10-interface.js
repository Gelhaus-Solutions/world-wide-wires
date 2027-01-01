/* ================= ACTIONS ================= */
function spend(c){if(S.cash<c){answer(tr('interface.not_enough_cash_wait_for_revenue'),'bad');return false;}S.cash-=c;return true;}
const ACT={
 linkCheck:({id})=>{const l=S.links.find(x=>x.id===id);if(!l||linkDown(l))return;linkCheckModal(l);},
 speed:({v})=>{v=+v;if(UI.clockLocked)return;if(![0,0.5,1,2,4,8].includes(v)||(S&&!rule('clock')&&v))return;if(v)UI.lastSpeed=v;UI.speed=v;renderHUD();},
 help:()=>showHelp(),
 dash:()=>{if(!S)return;const d=$('dash');d.hidden=!d.hidden;if(!d.hidden){renderDash();winIn($('dashCard'));}else winBack();},
 dashClose:()=>{$('dash').hidden=true;winBack();},
 dashTab:({k})=>{if(k==='infra')k='links';if(!DTABS.includes(k))return;UI.dtab=k;renderDash();const d=$('dash');if(d)d.scrollTop=0;},
 dashSort:({k})=>{if(!['name','asn','type','traffic','cost','lost'].includes(k))return;listReset('traffic');if(UI.dashSort===k)UI.dashDir=-(UI.dashDir||-1);else{UI.dashSort=k;UI.dashDir=k==='name'||k==='type'||k==='asn'?1:-1;}renderDash();},
 bank:()=>{if(S)openPage('bank');},
 // amount: what the button showed; when the company changed meanwhile, the new figure shows and nothing is borrowed.
 takeLoan:({bank,amount})=>{const o=S&&loanOffers().find(o=>o.bank===bank);if(!o)return;if(o.amount!==+amount){answer(tr('utilities.quote_changed'),'bad');after();return;}
   S.stats.loans=(S.stats.loans||0)+1;S.cash+=o.amount;S.loans.push(newLoan(o));answer(tr('interface.amt_from_bank_has_landed',{amt:fmt$(o.amount),bank:esc(BANKS[bank].name)}),'good');after();},
 repayLoan:({id})=>{const l=S.loans.find(x=>x.id===id);if(!l)return;const cost=repayCost(l);
   if(UI.confirm!==id){UI.confirm=id;renderPage();return;}UI.confirm=null;if(!spend(cost)){renderPage();return;}S.loans=S.loans.filter(x=>x!==l);
   answer(tr('interface.loan_from_bank_repaid_early',{bank:esc(BANKS[l.bank].name)}),'good');after();},
 leaseSwap:({a,b,src})=>{if(!S.pops[a]||!S.pops[b]||a===b)return;$('dash').hidden=true;UI.lmode='df';UI.dfSrc=['lease','build','cable'].includes(src)?src:isSub(a,b)?'cable':'build';UI.dfSys=glassLvl()>=3?'roadm':'lite';openLinkModal(a,b);},
 // bg: a tap on a dashboard row picks it in the side panel behind the dashboard, which stays open; Open goes there.
 dashLink:({id,bg})=>{if(!S.links.some(l=>l.id===id))return;if(!bg)$('dash').hidden=true;selectLink(id);focusLink(id);if(bg)renderDash();},
 dashPop:({city,bg})=>{if(!S.pops[city])return;if(!bg)$('dash').hidden=true;ACT.focusCity({city});UI.tab='links';renderPanel();if(bg)renderDash();},
 mapSet:({v})=>{if(!['auto','2d'].includes(v))return;mapGl(v==='auto');refreshSettings();},
 kbSet:({v})=>{if(v!=='qwerty'&&v!=='azerty')return;if(v==='azerty')PREFS.kb=v;else delete PREFS.kb;prefSave();refreshSettings();},
 animSet:({v})=>{if(!['auto','on','off'].includes(v))return;UI.anim=v;try{localStorage.setItem('ww-anim',v);}catch(e){}applyAnim();refreshSettings();},
 soundSet:({v})=>{UI.muted=v==='off';try{localStorage.setItem('ww-mute',UI.muted?'1':'0');}catch(e){}renderHUD();refreshSettings();},
 mute:()=>{UI.muted=!UI.muted;try{localStorage.setItem('ww-mute',UI.muted?'1':'0');}catch(e){}renderHUD();const t=document.querySelector('#modalCard .mtile.snd');if(t){t.outerHTML=soundTile();const n=document.querySelector('#modalCard .mtile.snd');if(n)n.focus({preventScroll:true});}},
 // Closing the cable planner puts its plan aside; a plan of more than its first pair says where it went.
 closePanel:()=>{const plan=spPick();if(plan)spEnd();UI.sel=null;UI.confirm=null;renderPanel();renderLeft();
   if(plan&&(UI.sp.lands.length>2||UI.sp.stubs.length)){undoKeep(()=>spDraft()&&!(UI.sel&&UI.sel.type==='plan'),()=>ACT.spOpen());answer(tr('own_sys.cable_plan_put_aside'),'',[{l:tr('own_sys.open_the_plan'),act:'spOpen',args:{}}]);}},
 closeModal:()=>closeModal(),
 tab:({t})=>{UI.tab=t;UI.confirm=null;renderPanel();},
 leftTab:({t})=>{const ch=UI.left!==t;UI.left=t;UI.leftOpen=true;renderLeft();if(ch)leftTop();},
 netFocus:({id})=>{if(!NET[id])return;$('dash').hidden=true;UI.netFocus=id;UI.nf='all';UI.left='nets';UI.leftOpen=true;UI.sel=null;renderPanel();renderLeft();const b=$('leftBody');if(b)b.scrollTop=0;},
 netFilter:({f})=>{UI.nf=f==='out'?'out':'all';listReset('nets');UI.nlQ='';UI.nlT='';UI.nlOpen=null;UI.netFocus=null;$('dash').hidden=true;UI.left='nets';UI.leftOpen=true;UI.sel=null;renderPanel();renderLeft();const b=$('leftBody');if(b)b.scrollTop=0;},
 meetGo:({city})=>{if(!isCity(city))return;$('dash').hidden=true;ACT.focusCity({city});if(S.pops[city]){UI.tab='peer';renderPanel();}},
 toggleLeft:()=>{UI.leftOpen=!UI.leftOpen;renderLeft();},
 // A tablet tucks the left panel away by its handle; it stays tucked, with nothing selected too, until the toggle brings it back.
 tuckLeft:()=>{UI.leftOpen=false;UI.leftTuck=true;renderLeft();},
 phoneTab:({t})=>{if(!['goals','deals','noc','nets'].includes(t))return;if($('modal').classList.contains('link-check'))closeModal();haptic(8);const ch=UI.left!==t;if(UI.leftOpen&&UI.left===t&&!UI.sel){UI.leftOpen=false;}else{UI.left=t;UI.leftOpen=true;UI.sel=null;renderPanel();}$('left').classList.remove('full');renderLeft();if(ch)leftTop();},
 phonePlay:()=>{if(playPause())haptic(10);},
 phoneSpeed:()=>{if(UI.clockLocked)return;if(S&&!rule('clock'))return;haptic(8);const cur=UI.speed||UI.lastSpeed||1,i=SPEEDS.indexOf(cur),n=SPEEDS[(i+1)%SPEEDS.length];UI.speed=n;UI.lastSpeed=n;renderHUD();},
 install:()=>{if(installEvt){installEvt.prompt();installEvt.userChoice.finally(()=>{installEvt=null;});return;}
   openModal(pitchHtml(false));},
 installHide:()=>{installCard=false;try{localStorage.setItem('ww-install-card','x');}catch(e){}if(!UI.started&&!$('modal').hidden&&$('nmIn'))showTitle();},
 pitchSkip:()=>{const p=UI.pendGame;UI.pendGame=null;UI.pitched=true;if(p)beginGame(...p);else closeModal();},
 badgesOpen:()=>{if(!S)return;$('dash').hidden=true;UI.fold=UI.fold||{};UI.fold.badges=true;
  if(isPhone()){UI.sel=null;renderPanel();$('left').classList.remove('full');}ACT.leftTab({t:'goals'});const h=document.querySelector('#leftBody .bhead');if(h&&h.scrollIntoView)h.scrollIntoView({block:'start'});},
 leftFold:({k})=>{if(!LEFT_FOLDS.includes(k))return;UI.fold=UI.fold||{};UI.fold[k]=!UI.fold[k];renderLeft();},
 findOpen:()=>findOpen(),
 findGo:({city})=>{if(!isCity(city))return;closeModal();$('dash').hidden=true;ACT.focusCity({city});},
 // A result of the find box: close it, remember the pick for next time, and go there with the action its screen already has.
 findPick:({k,id})=>{const e=S&&UI.started?findObj(k,id):null;if(!e||(k==='go'&&e.o.act))return;const o=e.o;closeModal();
  UI.findRecent=[{k,id},...(UI.findRecent||[]).filter(r=>r.k!==k||r.id!==id)].slice(0,FIND_CAP);
  if(k==='city')ACT.findGo({city:id});
  else if(k==='net'){ACT.netFocus({id});if(isPhone())$('left').classList.remove('full');}
  else if(k==='cust')ACT.custGo({id});
  else if(k==='offer'){if(!isCity(o.city))return;$('dash').hidden=true;ACT.focusCity({city:o.city});UI.offerAt=o.id;if(S.pops[o.city])UI.tab='cust';renderPanel();}
  else if(k==='link'){$('dash').hidden=true;ACT.selLink({id});}
  else if(o.dt){$('dash').hidden=true;ACT.dash();if(!$('dash').hidden)ACT.dashTab({k:o.dt});}
  else if(o.lt){$('dash').hidden=true;if(!isPhone())ACT.leftTab({t:o.lt});else if(!(UI.leftOpen&&UI.left===o.lt&&!UI.sel))ACT.phoneTab({t:o.lt});}
  else if(o.bank)ACT.bank();},
 findMore:({g})=>{if(!FIND_G.includes(g)||$('modal').hidden||!$('findIn'))return;UI.findMore=g;findDraw();},
 // A link from one of your POPs to a city you type instead of dragging to (#343): the same window the drag opens.
 findLink:({city})=>{if(!isCity(city)||!(S.pops[city]||osOn(city)))return;findOpen(city);},
 linkTo:({a,b})=>{if(!isCity(a)||!isCity(b)||a===b||!linkFromOk(a,1)||!linkToOk(b))return;$('dash').hidden=true;openLinkModal(a,b);},
 focusCity:({city})=>{selectCity(city);const C=CITY[city];cam.x=C.x;cam.y=C.y;cam.z=Math.max(cam.z,1.2);if(innerWidth<760)UI.leftOpen=false;renderLeft();},
 popStep:({d})=>{const L=popOrder(),n=L.length;if(!n)return;const i=UI.sel&&UI.sel.type==='city'?L.indexOf(UI.sel.id):-1;$('dash').hidden=true;ACT.focusCity({city:L[i<0?(d>0?0:n-1):(i+(d>0?1:n-1))%n]});},
 // The offer stays marked in its city's Offers here until something else is selected, so two offers in one city each get a press.
 offerStep:()=>{const L=offerOrder(),n=L.length;if(!n){answer(tr('hud_and_panels.no_open_offers_right_now_businesses'));return;}
  const i=L.findIndex(o=>o.id===UI.offerAt),o=L[(i+1)%n];$('dash').hidden=true;ACT.focusCity({city:o.city});UI.offerAt=o.id;if(S.pops[o.city])UI.tab='cust';renderPanel();
  const r=document.querySelector('#panelBody .row.on');if(r&&r.scrollIntoView)r.scrollIntoView({block:'nearest'});},
 zoomStep:({d})=>zoomAt(CW/2,CH/2,d>0?1.25:0.8),
 keys:()=>showKeys(),
 selLink:({id})=>{selectLink(id);focusLink(id);},
};
