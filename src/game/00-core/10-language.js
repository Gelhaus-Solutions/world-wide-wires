/* ================= TEXT =================
   Text is looked up by label: tr('pnis.delivery_2_to_6_weeks',vars) returns the English from src/i18n/en.js (inlined
   above the game) and fills {placeholders}. trn(label,n,vars) picks the "one" or "other" form of a plural. N_() marks
   a label kept in a table or a save, translated where it is shown. A label that is not in the dictionary comes back
   as it is. */
const LANG='en';
document.documentElement.lang=LANG;
// Empty inside the route worker, which shows no text.
const DICT=Object.assign(Object.create(null),window.I18N?.en);
const trKey=k=>DICT[k]??k;
const fillIn=(o,v)=>v?o.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m):o;
function tr(k,v){const o=trKey(k);return fillIn(typeof o==='string'?o:o.other,v);}
function trn(k,n,v){const o=trKey(k);return fillIn(typeof o==='string'?o:n===1?o.one:o.other,{n,...v});}
function N_(s){return s;}
