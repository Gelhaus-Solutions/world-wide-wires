const trLand=l=>l.kind==='df'&&!!l.own&&!l.sub&&!l.cable&&!l.cs&&!l.seat;
// How many pairs may be lit: on a fiber that holds only part of its trench, and on a Hyperscaler's cable, not the ones sold off it.
const pairTop=l=>pairsMax(l)-0;
/* Pairs going back into fiber d from p, a fiber in the same trenches: their count and what the right of way costs. */
const digKey=s=>s.trench||s.id;
// What a joined fiber's right of way costs is the sum of its spans', at every level of a chain.
const jnMo=l=>l.spans?l.mo=l.spans.reduce((n,s)=>n+jnMo(s),0):l.mo||0;
function trGive(d,p){const by=new Map(jnLeaves(d).map(s=>[digKey(s),s]));
  for(const s of jnLeaves(p)){const t=by.get(digKey(s));if(!t)continue;const n=(t.pc||PAIRS_RW)+(s.pc||PAIRS_RW);if(n<PAIRS_RW)t.pc=n;else delete t.pc;
    t.mo+=s.mo;}
  jnMo(d);}
/* The amplifier huts along a trench are powered once, however many of your fibers run through it: the part of its huts a
   fiber pays for, 1 for one that has its trenches to itself. use: how many fibers are in each trench (trUse()). */
function trUse(){const m=new Map();for(const l of S.links)if(trLand(l))for(const s of jnLeaves(l)){const k=digKey(s);m.set(k,(m.get(k)||0)+1);}return m;}
/* Fibers given up (already out of S.links): their pairs and right of way go to a fiber left in the same trench, a plain
   one before a joined one, so the trench is never lost or paid for by nobody. */
function trHand(gone){for(const g of gone)if(g&&trLand(g))for(const s of jnLeaves(g)){const k=digKey(s);
  const d=S.links.filter(l=>trLand(l)&&jnLeaves(l).some(t=>digKey(t)===k)).sort((x,y)=>!!x.spans-!!y.spans)[0];if(d)trGive(d,{...s,spans:undefined});}}
