function beginGame(nm,city,o={}){if(needPitch()&&!UI.pitched){UI.pendGame=[nm,city,o];openModal(pitchHtml(true));return;}slotLeave();slotNew();newGame(nm,city);{const a=+(UI.asnTxt||UI.asnSug||0);if(asnOk(a))S.asn=a;UI.asnSug=null;}S.mode=o.mode||'normal';
  // The rules are picked here and locked for the life of the network.
  {const pr=S.mode==='sandbox'?'sandbox':own(PRESETS,o.preset)&&o.preset!=='sandbox'?o.preset:'oncall';S.rules=makeRules(pr,o.rules);}
  if(S.mode==='sandbox'){S.cash=1e9;S.lvl=LEVELS.length;if(!chaosMul()){S.nextFail=1e9;S.nextEvent=1e9;}}
  // Every new network starts at ½ speed (#186), whatever the last one ran at: slow enough to look around, but things happen.
  UI.lastSpeed=rule('clock')?0.5:0;setSpeed(UI.lastSpeed);UI.resumeSpeed=null;if(S.mode==='normal'&&own(CHARTERS,o.charter))charterSign(o.charter);UI.started=true;closeModal();compute();cam.x=CITY[city].x;cam.y=CITY[city].y;cam.z=innerWidth<760?1.1:1.4;selectCity(city);
  toast(S.mode==='sandbox'?(chaosMul()?tr('scenarios.sandbox_mode_a_billion_dollars_chaos',{chaos:CHAOS[rule('chaos')].n}):tr('scenarios.sandbox_mode_a_billion_dollars_every')):tr('scenarios.welcome_name_the_ripe_ncc_assigned',{name:esc(nm),asn:S.asn,city:CITY[city].name}),'goal');
  // A Normal game asks for its charter first; the tutorial starts once it is signed.
  renderAll();save();if(S.mode!=='sandbox'){if(S.chartSet){tutorialStart();return;}
    charterAsk();if(!$('modal').hidden&&$('modal').className==='charter')UI.tutLater=true;else tutorialStart();}}
