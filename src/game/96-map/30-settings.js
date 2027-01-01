// Static markup: elements with data-i18n="label" get their text, and data-i18n-aria-label / data-i18n-title
// their attribute, from the dictionary once at boot.
function i18nDom(){for(const el of document.querySelectorAll('[data-i18n]'))el.textContent=tr(el.dataset.i18n);
  // The top bar's date shows under the title and install screens before a game starts: day 0.
  const d=document.getElementById('hDate');if(d)d.textContent=dateStr(0);
  for(const a of ['aria-label','title'])for(const el of document.querySelectorAll(`[data-i18n-${a}]`))el.setAttribute(a,tr(el.getAttribute('data-i18n-'+a)));}
// One button per [value,label] option; the current one is highlighted.
function segBtns(act,cur,opts){return opts.map(([v,l])=>segB(l,act,{v},cur===v)).join('');}
/* Animation setting: auto follows the system's reduced-motion preference, or force it on or off. */
/* Settings are per device (localStorage), not part of the save: they are about how you like to play. */
const PREF_DEF={rvNet:true};
let PREFS=(()=>{try{const j=JSON.parse(localStorage.getItem('ww-prefs')||'{}');return j&&typeof j==='object'?j:{};}catch(e){return {};}})();
const pref=k=>typeof PREFS[k]==='boolean'?PREFS[k]:PREF_DEF[k];
const prefSave=()=>{try{localStorage.setItem('ww-prefs',JSON.stringify(PREFS));}catch(e){}};
function setPref(k,v){if(!own(PREF_DEF,k))return;PREFS[k]=!!v;prefSave();}
// Space and the phone's play button: pause, or play again at the speed it ran before (#299).
function playPause(){if(UI.clockLocked||(S&&!rule('clock')))return false;if(UI.speed){UI.lastSpeed=UI.speed;UI.speed=0;}else UI.speed=UI.lastSpeed||1;renderHUD();return true;}
// Put the clock back at a speed (a new game, a loaded or resumed one): unless it is locked, then it runs as the lock says.
function setSpeed(v){UI.speed=UI.clockLocked&&HOOKS.speed?HOOKS.speed():v;}
// Settings in sections, one line each: what it is (and a short note under it) on the left, its control on the right.
function settingsHtml(){const seg=(lab,act,cur,opts,note)=>`<div class="setline"><div class="setl"><span>${lab}</span>${note?`<small>${note}</small>`:''}</div><div class="seg">${segBtns(act,cur,opts)}</div></div>`;
  const sec=t=>`<h3 class="sub4 sets">${t}</h3>`;
  return `<div style="display:flex;align-items:center"><h2 style="font-size:26px">⚙️ ${tr('common.settings')}</h2><button class="x" data-act="settingsClose" aria-label="${tr('common.close')}">×</button></div><p class="tagline">${tr('settings.saved_on_this_device')}</p><div class="setsb">
  ${sec(tr('settings.display_and_sound'))}
  ${seg(tr('common.sound'),'soundSet',UI.muted?'off':'on',[['on',tr('common.on')],['off',tr('common.off')]])}
  ${seg(tr('common.animations'),'animSet',UI.anim||'auto',[['auto',tr('common.auto')],['on',tr('common.on')],['off',tr('common.off')]],tr('settings.anim_auto_follows'))}
  ${seg(tr('settings.keyboard_layout'),'kbSet',kbAz()?'azerty':'qwerty',[['qwerty','QWERTY'],['azerty','AZERTY']],tr('settings.kb_note'))}
  ${seg(tr('settings.map_drawing'),'mapSet',GLX.want?'auto':'2d',[['auto',tr('common.auto')],['2d',tr('settings.always_2d')]],tr('settings.map_auto_uses_gpu')+(GLX.want&&!glCan()?' '+tr('settings.this_browser_cannot_so_the_map'):''))}
  
  
  ${sec(tr('settings.data_and_saves'))}${installRow()}
  ${sec(tr('settings.advanced'))}
  ${seg(tr('settings.diagnostic_info'),'vpSet',DIAG.on?'on':'off',[['on',tr('common.on')],['off',tr('common.off')]],tr('settings.diag_for_bug_reports'))}
  ${HOOKS.settings?HOOKS.settings():''}</div><div class="btns" style="margin-top:12px">${btn(tr('common.done_8dd3'),'settingsClose',{},'pink')}</div>`;}
const refreshSettings=()=>{if(UI.setOpen)openModal(settingsHtml());};
function animOn(){const m=UI.anim||'auto';if(m==='on')return true;if(m==='off')return false;try{return !matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return true;}}
function applyAnim(){const r=document.documentElement;r.classList.toggle('no-anim',UI.anim==='off');r.classList.toggle('anim-force',UI.anim==='on');if(!animOn())FLOATS.length=0;}
const toS=(wx,wy,k=0)=>[(wx+k*W-cam.x)*cam.z+CW/2,(wy-cam.y)*cam.z+CH/2];
const iconScale=()=>clamp(Math.sqrt(cam.z),0.7,1.35);
