const jnOther=(l,c)=>l.a===c?l.b:l.a;
// The leaf spans in order from city `from` (an end of l): [[span, from, to], …].
function jnHops(l,from){if(!l.spans)return [[l,from,jnOther(l,from)]];const [s0,s1]=from===l.a?l.spans:[l.spans[1],l.spans[0]];return [...jnHops(s0,from),...jnHops(s1,jnOther(s0,from))];}
const jnLeaves=l=>l.spans?l.spans.flatMap(jnLeaves):[l];
// A joined fiber's cut units: those of its spans, worked out once (the spans never change while joined).
const JN_U=new WeakMap();
function jnUnits(l){let u=JN_U.get(l);if(!u)JN_U.set(l,u=[...new Set(l.spans.flatMap(linkUnits))]);return u;}
// A cut on a joined fiber lands on one of its spans, the longer more often.
function jnCutUnit(l){const hs=jnLeaves(l);let r=Math.random()*l.km;for(const s of hs)if((r-=s.km)<0)return cutUnit(s);return cutUnit(hs[hs.length-1]);}
// The map draws a joined fiber along its spans, through the POPs where it was joined.
function jnPts(l){const pts=[];for(const [s,f,t] of jnHops(l,l.a)){const g=bezGeom({id:s.id+'>'+f,a:f,b:t},0);for(let j=pts.length?1:0;j<=20;j++)pts.push(qpt(g,j/20));}return pts;}
