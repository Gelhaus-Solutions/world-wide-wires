/* ---------- the admin panel: what it shows ---------- */
document.addEventListener('input',e=>{if(e.target.id==='admQ'){UI.admQ=e.target.value;renderPage();}});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.target.id!=='admV')return;e.preventDefault();ACT.admValue({id:UI.admTool});});
const admFind=text=>{const q=(UI.admQ||'').trim().toLowerCase();return !q||text.toLowerCase().includes(q);};
const admSwitch=(label,id)=>`<button class="tool" role="switch" aria-checked="${adm(id)}" data-act="admTool" data-args='{"id":"${id}"}'><span>${label}</span><i class="sw${adm(id)?' on':''}" aria-hidden="true"></i></button>`;
const admRow=id=>{const t=ADM_TOOLS[id];return t.sw?admSwitch(tr(t.l),id):`<button class="tool" data-act="admTool" data-args='{"id":"${id}"}'><span>${tr(t.l)}</span><b aria-hidden="true">›</b></button>`;};
function admAgo(at){const m=Math.floor((Date.now()-at)/60000);return m<1?tr('admin.just_now'):m<60?trn('admin.minutes_ago',m):trn('admin.hours_ago',Math.floor(m/60));}
function admFoot(){
  const b=UI.admBusy,mine=admStack.filter(admMine),last=mine[mine.length-1]||admStored();
  return `<footer class="admfoot">${b?`<span class="grow">${tr('admin.skipping',{n:b.n,total:b.days})}</span>${btn(tr('admin.stop'),'admStop',{},'ghost sm')}`
    :`<span class="grow">${last?`${tr('admin.last_what',{what:esc(last.label)})} <span class="meta">${admAgo(last.at)}</span>`:''}</span>${last?btn(tr('puzzles.undo'),'admUndo',{},'ghost sm'):''}`}${S.adminUsed?`<span class="admused">${tr('admin.used')}</span>`:''}</footer>`;}
// A group's box shows its first tools; the rest are a click away. A search shows every match.
const ADM_ROWS=7,ADM_LIST=40,ADM_CRISES=30;
const admIn=g=>Object.keys(ADM_TOOLS).filter(id=>ADM_TOOLS[id].g===g);
function admToolsHtml(){
  const searching=!!(UI.admQ||'').trim();
  const boxes=ADM_GROUPS.map(([g,i,l])=>{const all=admIn(g).filter(id=>admFind(tr(ADM_TOOLS[id].l)+' '+tr(l))),ids=searching?all:all.slice(0,ADM_ROWS),more=all.length-ids.length;
    return ids.length?`<section class="box tg"><h3><span aria-hidden="true">${i}</span> <span class="grow">${tr(l)}</span>${more?`<button class="more" data-act="admGroup" data-args='{"g":"${g}"}'>${tr('admin.n_more',{n:more})} ›</button>`:''}</h3>${ids.map(admRow).join('')}</section>`:'';}).join('');
  return `<div class="admsearch"><input id="admQ" type="search" autocomplete="off" placeholder="${esc(tr('admin.search'))}" aria-label="${esc(tr('admin.search'))}" value="${esc(UI.admQ||'')}">${ADM_STARS.map(id=>btn('★ '+tr(ADM_TOOLS[id].l),'admTool',{id},'ghost sm')).join('')}</div>
    <div class="scrolls admgrid">${boxes||`<p class="nothing">${tr('admin.no_match')}</p>`}</div>`;}
const admAskHead=title=>`<div class="admask"><h3>${title}</h3>${btn(tr('admin.back'),'admTab',{v:'tools'},'ghost sm')}</div>`;
function admGroupHtml(){
  const G=ADM_GROUPS.find(x=>x[0]===UI.admTool);if(!G)return admToolsHtml();
  return admAskHead(tr(G[2]))+`<div class="scrolls admlist admpick">${admIn(G[0]).map(admRow).join('')}</div>`;}
// What each step of a tool with more than one asks for.
const ADM_ASKS={cable:[N_('admin.pick_from'),N_('admin.pick_to')],add:[N_('admin.pick_kind'),N_('admin.pick_count'),N_('admin.pick_where')],merge:[N_('admin.pick_first'),N_('admin.pick_second')]};
function admAskHtml(){
  const id=UI.admTool,t=ADM_TOOLS[id];if(!t)return admToolsHtml();
  const step=(UI.admPicked||[]).length,ask=ADM_ASKS[id],head=admAskHead(tr(t.l)+(ask?': '+tr(ask[step]):''));
  if(t.view==='choice')return head+`<div class="btns">${ADM_CHOICES[id].map(c=>btn(tr(c[1]),'admChoose',{id,k:c[0]},'ghost')).join('')}</div>`;
  if(t.view==='number'||t.view==='text'){const label=id==='cash'?tr('admin.cash_amount'):id==='jump'?tr('admin.jump_days'):tr('admin.new_name'),v=id==='cash'?Math.round(S.cash):id==='jump'?90:S.name;
    return head+`<div class="admvalue"><label for="admV">${label}</label><input id="admV" type="text" autocomplete="off" ${t.view==='number'?'inputmode="numeric" ':''}value="${esc(String(v))}">${btn(tr('admin.do_it'),'admValue',{id})}</div>`;}
  const L=t.list(UI.admPicked||[]).filter(x=>admFind(x[1]));
  return head+`<div class="admsearch"><input id="admQ" type="search" autocomplete="off" placeholder="${esc(tr('admin.filter'))}" aria-label="${esc(tr('admin.filter'))}" value="${esc(UI.admQ||'')}"></div>
    <div class="scrolls admlist admpick">${L.slice(0,ADM_LIST).map(([v,name,info])=>`<button class="tool" data-act="admPick" data-args='${esc(JSON.stringify({id,v}))}'><span>${esc(name)}</span><em>${esc(info)}</em></button>`).join('')||`<p class="nothing">${tr('admin.no_match')}</p>`}${L.length>ADM_LIST?`<p class="more">${tr('desk.n_more',{n:L.length-ADM_LIST})}</p>`:''}</div>`;}
// Change one customer: name, what they pay, how happy they are, how long they stay.
function admEditHtml(){
  const b=S.biz.find(x=>x.id===(UI.admPicked||[])[0]),E=UI.admEdit;if(!b||!E)return admToolsHtml();
  return admAskHead(esc(b.name))+`<div class="admedit"><label for="admName">${tr('admin.name')}</label><input id="admName" type="text" autocomplete="off" maxlength="80" value="${esc(b.name)}">
    ${BIZ_T[b.type].event?'':`<label for="admPrice">${tr('admin.price_a_month')}</label><input id="admPrice" type="text" autocomplete="off" inputmode="numeric" value="${Math.round(bizMo(b))}">`}
    <span>${tr('admin.happiness')}</span><div class="btns">${ADM_MOODS.map(([v,l])=>segB(tr(l),'admMood',{v},E.mood===+v)).join('')}</div>
    ${clOn(b)?`<span>${tr('admin.contract')}</span><div class="btns">${ADM_MONTHS.map(([v,l])=>segB(tr(l),'admMonths',{v},E.months===+v)).join('')}</div>`:''}
    <span></span><div class="btns">${btn(tr('admin.do_it'),'admChange',{})}</div></div>${BIZ_T[b.type].event?'<input id="admPrice" type="hidden" value="">':''}`;}
// The best answer to a crisis, in a line.
function admAnswer(i){
  if(i.type==='ddos')return tr('admin.best_filter');
  return i.cost>0&&!(i.slow&&i.rushed)?tr('admin.best_fix',{fix:plain(i.fix||tr('common.rush_repair')),price:fmt$(i.cost)}):trn('admin.best_wait',Math.max(1,i.until-S.day));}
function admCrisisHtml(i){
  const solve=admSolvable().includes(i);
  return `<article class="di${i.frozen?' frozen':''}" data-key="${esc(i.id)}"><h3>${esc(plain(incTitle(i.type)))}</h3><p>${esc(plain(i.msg))} ${tr('ui.n_d_left',{n:Math.max(1,i.until-S.day)})}${i.frozen?' · '+tr('admin.is_frozen'):''}</p>${UI.admAnswers?`<p class="answerline">${esc(admAnswer(i))}</p>`:''}
    <div class="btns">${btn(tr('admin.skip_it'),'admSkipCrisis',{id:i.id})}${solve?btn(tr('admin.solve_it'),'admSolveCrisis',{id:i.id},'ghost'):''}${btn(i.frozen?tr('admin.unfreeze'):tr('admin.freeze'),'admFreeze',{id:i.id},'ghost')}${btn(tr('admin.make_worse'),'admWorse',{id:i.id},'ghost')}</div></article>`;}
function admCrisesHtml(){
  const L=S.inc;
  return `<div class="desk admcrises"><div class="dcol"><div class="admask"><h3>${tr('admin.running_n',{n:L.length})}</h3>${L.length?btn(tr('admin.skip_every'),'admTool',{id:'skipAll'},'sm')+(admSolvable().length?btn(tr('admin.solve_every'),'admTool',{id:'solveAll'},'ghost sm'):''):''}</div>
    ${L.slice(0,ADM_CRISES).map(admCrisisHtml).join('')}${L.length>ADM_CRISES?`<p class="more">${tr('desk.n_more',{n:L.length-ADM_CRISES})}</p>`:''}</div>
    <aside class="dside"><section class="box tg"><h3>${tr('admin.always')}</h3>${['noCrises','calm','twice','nothingBreaks'].map(admRow).join('')}</section>${btn(tr('admin.random'),'admTool',{id:'random'})}</aside></div>`;}
function admUndoHtml(){
  const mine=admStack.filter(admMine).reverse(),stored=!mine.length&&admStored();
  const L=mine.length?mine:stored?[stored]:[];
  return `<div class="scrolls admlist">${L.map((e,n)=>`<div class="tool"><span>${esc(e.label)} <span class="meta">${admAgo(e.at)}</span></span>${btn(n?tr('admin.undo_to_here'):tr('puzzles.undo'),'admUndo',{n},'ghost sm')}</div>`).join('')||`<p class="nothing">${tr('admin.nothing_to_undo')}</p>`}</div>`;}
function adminHtml(){
  const v=UI.admView||'tools',tab=(k,l)=>`<button class="${v===k||(k==='tools'&&['ask','edit','group'].includes(v))?'on':''}" role="tab" aria-selected="${v===k}" data-act="admTab" data-args='{"v":"${k}"}'>${l}</button>`;
  return pageHead(tr('desk.admin_panel'),`<div class="segc admtabs" role="tablist">${tab('tools',tr('admin.all_tools'))}${tab('crises',tr('admin.crises'))}${tab('undo',tr('puzzles.undo'))}</div>`)
    +(v==='crises'?admCrisesHtml():v==='undo'?admUndoHtml():v==='ask'?admAskHtml():v==='edit'?admEditHtml():v==='group'?admGroupHtml():admToolsHtml())+admFoot();}
