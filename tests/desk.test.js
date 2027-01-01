// Nothing opens over the map by itself, what the game says survives a save, and an admin tool can be taken back.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load, browser, flush } = require('./harness');

const SRC = path.join(__dirname, '..', 'src');
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const start = (opts) => { const h = load(opts); h.ev("ACT.start({});UI.pitched=true"); return h; };
// The game as the player owns it, read as a load reads it: not the camera, the clock's speed, or the mark an admin tool leaves.
const game = (h) => JSON.parse(h.ev('JSON.stringify({...packSave(migrate(JSON.parse(JSON.stringify(packSave(S))))),cam:0,uiSpeed:0,adminUsed:0,sv:0})'));

test('the old pop-ups are gone, not hidden', () => {
  // src/agent/ keeps the names of its own protocol; the page players get has none of them.
  for (const f of files(SRC).filter((f) => !f.includes(`${path.sep}agent${path.sep}`) && !f.includes(`${path.sep}i18n${path.sep}`)))
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /\btoast(T1)?\s*\(|id=["']toasts["']|#toasts\b|\bshowHint\b/, path.relative(SRC, f));
});

test('a year of play opens nothing by itself', () => {
  const h = start();
  h.ev("S.cash=5e7;ACT.launchBB({city:S.home});ACT.pageClose();closeModal()");
  for (let d = 0; d < 365; d++) {
    const open = h.ev("dayTick();renderAll();[!$('modal').hidden&&$('modal').className,!$('page').hidden&&UI.page,!$('dash').hidden&&'dashboard',!$('answer').hidden&&'answer',document.querySelector('.toast')&&'toast'].filter(Boolean).join()");
    assert.equal(open, '', `day ${d}`);
  }
  const opened = () => h.ev("[!$('modal').hidden&&'modal',!$('page').hidden&&UI.page,!$('dash').hidden&&'dashboard',!$('answer').hidden&&'answer'].filter(Boolean).join()");
  // A save that cannot be written waits on the desk.
  h.ev("window.__set=Storage.prototype.setItem;Storage.prototype.setItem=()=>{const e=new Error('full');e.name='QuotaExceededError';throw e;};save(true);renderAll()");
  assert.equal(h.ev('deskItems()[0].key'), 'save');
  assert.equal(opened(), '', 'save error');
  h.ev('Storage.prototype.setItem=window.__set');
  // Game over says so on the banner, and nothing else.
  h.ev('S.cash=-1e9;dayTick();renderAll()');
  assert.equal(h.ev('S.lost'), true);
  assert.equal(opened(), '', 'game over');
  assert.equal(h.ev("$('mega').hidden"), false);
  assert.deepEqual(h.errors, []);
});

test('a decision put off comes back before its deadline', () => {
  const h = start();
  h.ev("S.cash=5e7;ACT.buildPop({city:'lon'});ADM_TOOLS.add.pick(['dia','1','lon']);compute();const b=S.biz[S.biz.length-1];b.hag={rate:b.rate*0.8,until:S.day+25};window.__id=b.id");
  const key = h.ev("deskItems().find(i=>i.key.startsWith('hag:')).key");
  h.ev(`ACT.deskLater({key:'${key}'})`);
  assert.equal(h.ev(`S.later['${key}']<S.biz.find(b=>b.id===window.__id).hag.until`), true);
  h.ev(`S.day=S.later['${key}']`);
  assert.equal(h.ev(`deskItems().some(i=>i.key==='${key}')`), true);
  // With too little time left, it cannot be put off.
  h.ev(`S.later={};S.day=S.biz.find(b=>b.id===window.__id).hag.until-3;ACT.deskLater({key:'${key}'})`);
  assert.equal(h.ev(`S.later['${key}']`), undefined);
});

test('a venture loan of an older save is still owed', () => {
  const h = start();
  h.ev('window').__txt = JSON.stringify({ ...JSON.parse(h.ev('JSON.stringify(packSave(S))')),
    loans: [{ id: 'v', bank: 'vult', start: 1, amount: 900000, got: 900000, bal: 900000, apr: 0, pay: 0, left: 0, term: 0, share: 0.12, covs: ['blitz'] }] });
  const load1 = () => h.ev('JSON.stringify(migrate(JSON.parse(window.__txt)).loans)');
  const [l] = JSON.parse(load1());
  assert.equal(l.bal, 900000);
  assert.ok(l.pay > 900000 / l.left, 'a monthly payment that pays it off');
  // Loaded once more, it is the same loan.
  h.ev('window').__txt = JSON.stringify({ ...JSON.parse(h.ev('window.__txt')), loans: [l] });
  assert.deepEqual(JSON.parse(load1()), [l]);
});

test('what the game had to say is in the save and comes back', () => {
  const h = start();
  h.ev(`diary('left','Somebody left.');lostNote({type:'dia',bw:10,rate:100},'sad');paper('News.','',[{act:'leftTab',args:{t:'deals'}}]);
    mark('Trouble','bad',[],{a:'city',v:S.home});banner('Very big trouble','bad');S.later={'hot:fra:lon':40};S.deskSeen={'win:t1':3};ACT.adminOpen();ACT.admTool({id:'nothingBreaks'})`);
  const keep = (s) => ({ diary: s.diary, news: s.news, marks: s.marks, huge: s.huge, later: s.later, deskSeen: s.deskSeen, admin: s.admin, used: s.adminUsed });
  const before = keep(JSON.parse(h.ev('JSON.stringify(packSave(S))')));
  assert.equal(before.used, true);
  h.ev('window').__txt = h.ev('JSON.stringify(packSave(S))');
  assert.deepEqual(keep(JSON.parse(h.ev('JSON.stringify(packSave(migrate(JSON.parse(window.__txt))))'))), before);
  // What a save claims beyond the known shapes is dropped.
  h.ev('window').__txt = JSON.stringify({ ...JSON.parse(h.ev('window.__txt')), marks: [{ a: 'x', v: 'y', t: 'z' }], admin: { nonsense: 1, noCrises: 1 }, later: { '<b>': 1 } });
  const bad = JSON.parse(h.ev('JSON.stringify(packSave(migrate(JSON.parse(window.__txt))))'));
  assert.deepEqual([bad.marks, bad.admin, bad.later], [[], { noCrises: true }, {}]);
});

test('every admin tool that changes the game can be undone', async () => {
  const h = start();
  h.ev("S.cash=5e7;ACT.launchBB({city:S.home});ACT.buildPop({city:'lon'});for(let i=0;i<40;i++)dayTick();compute();ACT.adminOpen()");
  // Something for every tool to act on: a subsea cable, and two customers alike with unhappy faces and little traffic.
  h.ev("ADM_TOOLS.add.pick(['dia','5','lon']);for(const b of S.biz)b.mood=50;ADM_TOOLS.cable.pick([S.home,'lon']);compute()");
  // Each of these acts on what the setup above gives it, so a tool that quietly stopped working shows here.
  const acts = ['cable', 'remove', 'add', 'traffic', 'change', 'merge', 'linkAll', 'stage', 'goal', 'rain'], changed = [];
  const ids = JSON.parse(h.ev('JSON.stringify(Object.keys(ADM_TOOLS))'));
  for (const id of ids) {
    const before = game(h), stacked = h.ev('admStack.length&&admStack[admStack.length-1].at+admStack[admStack.length-1].txt.length');
    const view = h.ev(`ADM_TOOLS['${id}'].view||''`);
    if (view === 'choice') h.ev(`ACT.admChoose({id:'${id}',k:ADM_CHOICES['${id}'][0][0]})`);
    else if (view === 'number' || view === 'text') h.ev(`ACT.admTool({id:'${id}'});$('admV').value='${id === 'rename' ? 'Other Name' : 5}';ACT.admValue({id:'${id}'})`);
    else if (view) {
      h.ev(`ACT.admTool({id:'${id}'})`);
      for (let step = 0; step < 3; step++) h.ev(`{const b=document.querySelector('[data-act="admPick"]');if(b&&UI.admView==='ask')ACT.admPick(JSON.parse(b.dataset.args))}`);
      h.ev("if(UI.admView==='edit'){$('admName').value='Other Name';$('admPrice').value='1234';ACT.admChange()}");
      h.ev('closeModal()');
    } else h.ev(`ACT.admTool({id:'${id}'})`);
    // Days are skipped in portions, with the page in between.
    while (h.ev('!!UI.admBusy')) await flush(1);
    const did = h.ev('admStack.length&&admStack[admStack.length-1].at+admStack[admStack.length-1].txt.length') !== stacked;
    if (!did) { assert.deepEqual(game(h), before, `${id} did nothing, so it changed nothing`); continue; }
    if (JSON.stringify(game(h)) !== JSON.stringify(before)) changed.push(id);
    assert.equal(h.ev('S.adminUsed'), true, id);
    h.ev('admUndo()');
    assert.deepEqual(game(h), before, `undo of ${id}`);
    assert.equal(h.ev('S.adminUsed'), true, `${id}: the mark stays`);
  }
  assert.deepEqual(acts.filter((id) => !changed.includes(id)), []);
  assert.deepEqual(h.errors, []);
});

test('the last admin action can be undone after a reload', async () => {
  const b = browser(), tab = new Map();
  const a = start({ browser: b, tab });
  a.ev('save(true)');
  const cash = a.ev('S.cash');
  a.ev("ACT.adminOpen();ACT.admTool({id:'billion'});save(true)");
  assert.equal(a.ev('S.cash'), cash + 1e9);
  b.close(a.dom.window);
  const again = load({ browser: b, tab });
  await flush();
  assert.equal(again.ev('S.cash'), cash + 1e9);
  again.ev('admUndo()');
  assert.equal(again.ev('S.cash'), cash);
  assert.equal(again.ev('S.adminUsed'), true);
});

test('a bankruptcy takes the save at once, and undoing the admin tool that caused it brings it back', () => {
  const h = start(), saved = () => h.ev("Object.keys(localStorage).some(k=>k.startsWith('ww-save-v1:'))");
  h.ev("S.cash=5e7;ACT.launchBB({city:S.home});save(true);ACT.adminOpen();ACT.admTool({id:'broke'});dayTick()");
  assert.equal(h.ev('S.lost'), true);
  assert.equal(saved(), false, 'nothing to come back to after a reload');
  h.ev('admUndo()');
  assert.equal(h.ev('!!S.lost'), false);
  assert.equal(saved(), true);
  assert.deepEqual(h.errors, []);
});
