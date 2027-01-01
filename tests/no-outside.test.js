// The guard on outside calls: the built page asks nothing of any origin but the one it came from. Checked three
// ways: the policy the browser enforces, what the files point at, and every request made while playing.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { load } = require('./harness');

const ROOT = path.join(__dirname, '..');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'ww-site-'));
execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build.js')], { env: { ...process.env, OUT }, stdio: 'pipe' });
const PAGE = path.join(OUT, 'index.html');
const HTML = fs.readFileSync(PAGE, 'utf8');
test.after(() => fs.rmSync(OUT, { recursive: true, force: true }));

const ORIGIN = 'https://tests.invalid';
// Same origin, or content that is already in the page.
const inside = (u) => { const s = String(u); return /^(data|blob|about):/.test(s) || new URL(s, `${ORIGIN}/`).origin === ORIGIN; };

test('the policy allows this origin only', () => {
  const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(HTML);
  assert.ok(csp, 'the built page carries a policy');
  assert.match(csp[1], /default-src 'self'/);
  for (const d of csp[1].split('; ')) {
    for (const src of d.split(' ').slice(1)) assert.match(src, /^('self'|'none'|'unsafe-inline'|'sha256-[^']+'|data:|blob:)$/, d);
  }
});

test('the files of the site point at nothing outside', () => {
  // Without the scripts: what they request is played below.
  const markup = HTML.replace(/<script\b[\s\S]*?<\/script[^>]*>/gi, '');
  for (const m of markup.matchAll(/<(?:link|img|iframe|video|audio|source|object|embed|form|use)\b[^>]*?\s(?:href|src|srcset|data|action)="([^"]*)"/gi)) assert.ok(inside(m[1]), m[0]);
  for (const m of markup.matchAll(/(?:url\(\s*['"]?|@import\s+['"])([a-z]+:\/\/[^'")\s]+|\/\/[^'")\s]+)/gi)) assert.ok(inside(m[1]), m[0]);
  const manifest = JSON.parse(fs.readFileSync(path.join(OUT, 'site.webmanifest'), 'utf8'));
  for (const i of manifest.icons) assert.ok(inside(i.src), i.src);
});

test('playing the built page requests nothing from another origin', async () => {
  const asked = [];
  const note = (u) => asked.push(String(u));
  const h = load({ file: PAGE, gzip: true, beforeParse: (w) => {
    w.fetch = (u) => { note(u && u.url || u); return w.Promise.reject(new w.Error('offline')); };
    const open = w.XMLHttpRequest.prototype.open;
    w.XMLHttpRequest.prototype.open = function (m, u, ...r) { note(u); return open.call(this, m, u, ...r); };
    for (const name of ['WebSocket', 'EventSource', 'Worker', 'SharedWorker']) w[name] = class { constructor(u) { note(u); } postMessage() {} addEventListener() {} close() {} send() {} terminate() {} };
    w.navigator.sendBeacon = (u) => { note(u); return true; };
    w.open = (u) => { if (u) note(u); return null; };
  } });
  // A network with a bit of everything on screen, a month of days, and every panel, sheet and window.
  h.ev(`UI.pitched=true;ACT.start({});S.cash=1e8;ACT.buildPop({city:'ams'});ACT.buildPop({city:'par'});ACT.launchBB({city:'fra'});
    UI.pending=null;UI.lmode='wave';openLinkModal('fra','ams');ACT.buildLink({tier:1});closeModal();`);
  h.ev(`for(let d=0;d<30;d++){for(const o of S.offers.slice())if(bHas(o))ACT.accept({id:o.id});closeModal();dayTick();}closeModal();`);
  for (const act of ['menu', 'settings', 'settingsClose', 'bank', 'bankClose', 'help', 'closeModal', 'xferRecv', 'closeModal', 'xfer', 'closeModal', 'toTitle', 'cont']) {
    h.ev(`ACT.${act}&&ACT.${act}({})`);
  }
  h.ev(`for(const c of ['fra','ams']){UI.sel={type:'city',id:c};for(const t of ['cust','up','peer','infra']){UI.tab=t;renderPanel();}}
    for(const l of ['goals','deals','noc','nets']){UI.left=l;UI.leftOpen=true;renderLeft();}showTitle();checkUpdate();`);
  await new Promise((r) => setTimeout(r, 200));
  // Whatever the page put into itself on the way (pictures, styles, links a browser would fetch).
  for (const el of h.dom.window.document.querySelectorAll('img[src],link[href],script[src],iframe[src],source[src],video[src],audio[src],use[href]')) note(el.getAttribute('src') || el.getAttribute('href'));
  assert.deepEqual(asked.filter((u) => !inside(u)), []);
  assert.deepEqual(h.errors, []);
});
