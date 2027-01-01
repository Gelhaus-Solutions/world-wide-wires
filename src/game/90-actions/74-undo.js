/* ---------- Undo instead of "are you sure?" ----------
   A removal that costs nothing and can be put back exactly (cancelling a transit port or a PNI past its term: no fee, no refund, no
   customer lost, nothing that waits for a day) acts on the first tap, and Undo stands in the top bar for a few seconds. The
   snapshot is the few parts of S the action changes, as shallow copies taken before it (a removal does not change the
   objects in them); Undo puts them back while nothing else has changed them and the day has not moved on. A removal that
   finished a goal or a badge, or moved money, gets no Undo. Nothing of it is saved: it lives in UI.undo, and a new day,
   another network or the time running out ends it. Anything that costs money, pays a penalty, loses a customer or cannot
   be put back exactly keeps its two taps (UI.confirm). */
const UNDO_ACTS=new Set(['cancelTransit','cancelPni']),UNDO_MS=6000;
const undoCopy=v=>Array.isArray(v)?v.slice():v&&typeof v==='object'?{...v}:v;
const undoSame=(x,y)=>{if(Array.isArray(x))return Array.isArray(y)&&x.length===y.length&&x.every((v,i)=>v===y[i]);
  if(x&&typeof x==='object'){if(!y||typeof y!=='object')return false;const a=Object.keys(x);return a.length===Object.keys(y).length&&a.every(k=>x[k]===y[k]);}return x===y;};
const undoMarks=()=>Object.keys(S.done||{}).length+':'+Object.keys(S.ach||{}).length+':'+S.cash+':'+(S.won?1:0);
const undoLive=u=>!!u&&!!S&&u.S===S&&u.day===S.day&&u.keys.every((k,i)=>undoSame(S[k],u.a[i]));
// Run fn (the removal), then offer Undo; html says what was done, on the button that was clicked.
function undoDo(fn,keys,html){if(!S)return fn();const u={S,day:S.day,keys,b:keys.map(k=>undoCopy(S[k])),g:undoMarks()};fn();
  if(!S||S!==u.S||S.day!==u.day||undoMarks()!==u.g)return;
  u.a=keys.map(k=>undoCopy(S[k]));if(u.a.every((v,i)=>undoSame(v,u.b[i])))return;
  undoEnd();UI.undo=u;answer(html);undoShow();const t0=performance.now();
  // The day moving on (or another network) ends it at once.
  u.w=setInterval(()=>{if(UI.undo!==u||!undoLive(u)||performance.now()-t0>UNDO_MS)undoEnd(u);},300);}
/* What can be put back whenever asked (the site spread, a cable plan put aside) has no time limit: it stands until
   another Undo takes its place, its network is left, or there is nothing left to put back (live). */
function undoKeep(live,run){if(!S)return;undoEnd();const u=UI.undo={S,live,run};undoShow();
  u.w=setInterval(()=>{if(UI.undo!==u||u.S!==S||!u.live())undoEnd(u);},300);}
function undoShow(){const b=$('undoBtn');if(b)b.hidden=!UI.undo;}
function undoEnd(u=UI.undo){if(!u)return;clearInterval(u.w);if(UI.undo===u)UI.undo=null;undoShow();}
Object.assign(ACT,{
 undo:()=>{const u=UI.undo;if(!u)return;if(u.run){undoEnd(u);if(u.S===S&&u.live())u.run();return;}const ok=undoLive(u);undoEnd(u);if(!ok){answer(tr('undo.too_late'));return;}
   u.keys.forEach((k,i)=>{S[k]=undoCopy(u.b[i]);});after();},
});
