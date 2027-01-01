// POP standards (#315): save one, bring a POP up to one, bring every POP of a kind up to it.
Object.assign(ACT,{
 ptSave:({city,k})=>{const p=S.pops[city];if(!ptOn()||!p||!POP_TIERS.includes(k))return;const T=ptO();T.def[k]={g:p.rgen||0,rt:Math.min(RMAX,p.routers||1)};T.at[city]=k;
   answer(esc(tr('pop_tiers.saved',{kind:ptName(k),desc:`${T.def[k].rt} × ${RG[T.def[k].g].n}`})),'good');after();},
 // cost: the price on the button; a plan that changed under it buys nothing. A POP that already meets it is only marked.
 ptApply:({city,k,cost})=>{if(!ptOn()||!S.pops[city]||!POP_TIERS.includes(k)||!ptO().def[k])return;const q=ptPlan(city,k);
   if((q?q.cost:0)!==+cost){answer(tr('utilities.quote_changed'),'bad');after();return;}
   if(q&&q.why){answer(esc(q.why),'bad');return;}if(q&&S.cash<q.cost){answer(tr('interface.not_enough_cash_wait_for_revenue'),'bad');return;}
   S.popTiers.at[city]=k;const ok=!q||ptRun(city,q);
   answer(esc(ok?tr('pop_tiers.city_is_kind',{city:CITY[city].name,kind:ptName(k)}):tr('pop_tiers.not_all',{city:CITY[city].name})),ok?'good':'bad');after();},
 ptAll:({k,cost,city})=>{if(!ptOn()||!POP_TIERS.includes(k))return;const A=ptAll(k);if(!A.todo.length)return;
   if(A.cost!==+cost){utilitiesModal(city,tr('utilities.quote_changed'));return;}
   if(S.cash<A.cost){answer(tr('interface.not_enough_cash_wait_for_revenue'),'bad');return;}
   let n=0;for(const {c,q} of A.todo)if(ptRun(c,q))n++;
   after();utilitiesModal(city,trn('pop_tiers.bulk_done',n,{kind:ptName(k)}));},
});
