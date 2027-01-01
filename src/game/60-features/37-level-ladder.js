/* ---------- The level ladder: what a customer level asks and how the game tells it ----------
   You count POPs and continents with a POP. LV_REQ and LEVELS are the numbers and the names. */
const lvPlaces=()=>Object.keys(S.pops).length;
const lvNeed=i=>{const q=LV_REQ[i];return {pk:q.pk,pops:q.pops,reg:lvReg(i)};};
const lvRegions=()=>regionsCount();
const lvPlacesLabel=()=>tr('common.pops');
// Level i (0-based): {n, q, unlock}.
const lvInfo=i=>LEVELS[i];
const lvTitle=lv=>tr('hud_and_panels.customer_level_lv_name',{lv,name:lvInfo(lv-1).n});
const lvEyebrow=lv=>tr('progress.customer_level_lv_of_max',{lv,max:LEVELS.length});
const lvToast=lv=>{const L=lvInfo(lv-1);return tr('day_tick.customer_level_lv_name_new_customers',{lv,name:L.n,unlock:L.unlock})+`<br><i>${esc(L.q)}</i>`;};
// What the next level brings (nx: lvInfo(lv), or nothing at the top); req: the Deals tab, which also says what it asks.
const lvNext=(nx,req)=>{if(!nx)return tr('common.every_customer_type_is_unlocked_go');
  return req?tr('hud_and_panels.next_req_unlocks_what',{req:nx.req,what:lc1(nx.unlock)}):tr('common.every_customer_type_is_unlocked_go');};
