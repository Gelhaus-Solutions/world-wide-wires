// The optical grid (Real optics, 60-features/39-optical-grid.js): ROADM cards, optical sites, express waves.
Object.assign(ACT,{
 lpRm:({id})=>{const x=(S.lps||[]).find(x=>x.id===id);if(!x)return;if(x.sold){toast(tr('optical_grid.sold_keeps'),'bad');sfx('err');return;}
   if(UI.confirm!=='lp'+id){UI.confirm='lp'+id;renderPanel();return;}UI.confirm=null;S.lps=S.lps.filter(y=>y!==x);LPV++;soloMet(S);S.spares=S.spares||{};S.spares[x.o]=(S.spares[x.o]||0)+1+x.regen.length;
   UI.sel=null;toast(trn('links.n_optic_back_on_the_spares_shelf',1+x.regen.length),'good');after();},
 selLp:({id})=>{if(!lpOn()||!lpIx().by.get(id))return;UI.sel={type:'lp',id};UI.confirm=null;if(isTablet()||isPhone())UI.leftOpen=false;closeModal();renderPanel();renderLeft();}
});
