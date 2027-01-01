/* ---------- click delegation ---------- */
// A click by the player. With "Everything is free" on, what it cost comes back (not what an admin tool itself set).
function tapRun(fn){const c=S&&adm('free')?S.cash:null;UI.admOwn=false;const r=fn();if(c!==null&&!UI.admOwn&&S&&adm('free')&&S.cash<c){S.cash=c;renderHUD();save();}return r;}
let pressing=false;
document.addEventListener('pointerdown',e=>{if(e.target.closest('#panel,#left,#dash,#modal,#tabbar,#page,#mega,#pzBox'))pressing=true;});
addEventListener('pointerup',()=>setTimeout(()=>pressing=false,0));
addEventListener('pointercancel',()=>{pressing=false;});addEventListener('blur',()=>{pressing=false;});
document.addEventListener('change',e=>{const el=e.target.closest('[data-chg]');if(!el||(!S&&el.dataset.chg!=='pickHome'))return;const fn=ACT[el.dataset.chg];if(!fn)return;let a={};try{a=el.dataset.args?JSON.parse(el.dataset.args):{};}catch(err){}tapRun(()=>fn({...(a&&typeof a==='object'?a:{}),v:el.value}));});
/* Taps that land on the wrong thing (#44): a real tap only fires the button it went down on, never something that
   appeared or moved under the finger, nothing behind a menu that opened or closed mid-tap, and nothing in the
   first half second after a tap opened or scrolled its cable system's panel (a double tap). Synthetic clicks (keyboard, tests) are not affected. */
let PD={t:0,b:null};
document.addEventListener('pointerdown',e=>{PD={t:performance.now(),b:e.target.closest('[data-act]')};},true);
function tapOk(e,b){if(!e.isTrusted||!PD.t||e.detail===0)return true;const now=performance.now();if(now-PD.t>4000)return true;
  if(PD.b!==b)return false;if((UI.layerAt||0)>PD.t)return false;return !(b.closest('#panel')&&PD.t-(UI.panelAt||0)<500);}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;if(!$('modal').hidden&&!b.closest('#modal'))return;if(!tapOk(e,b))return;audioInit();const fn=ACT[b.dataset.act];if(!fn)return;if(!S&&!['start','keys','randomName','pickStart','cont','help','helpClose','newgame','mute','animSet','mapSet','soundSet','closeModal','speed','whatsNewShow','updateNow','updateLater','importPick','importGo','modeSet','presetSet','chaosSet','titleStep','titleCo','titleLv','settings','settingsClose','prefSet','vpSet','kbSet','install','installHide','pitchSkip','slotMenu','slotExport','slotDel','slotDelGo','slotBack','slotSwitch','slotTake','slotSpace','toTitle','xfer','xferShare','xferLink','xferFile','xferRecv','xferPaste'].includes(b.dataset.act))return;let a={};try{a=JSON.parse(b.dataset.args||'{}');}catch(_){}tapRun(()=>fn(a));});

