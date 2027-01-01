// The shipped site: build, static files, CSP and service worker.
// One block per area, each in a function of its own so their names never clash.

// ─── build ─────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const OUT = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'tubes-build-'));
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');

test('a release build refuses to ship without release notes', () => {
  assert.throws(() => execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, stdio: 'pipe', env: { ...process.env, OUT, VERSION: '9.9.9', REQUIRE_NOTES: '1' } }));
  assert.throws(() => execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, stdio: 'pipe', env: { ...process.env, OUT, VERSION: '1.0; rm -rf /' } }), 'junk versions are rejected');
});

test('src: the game never names the agent code, which only the development page has (docs/adr/0004-dev-only-code.md)', () => {
  // Everything src/agent/ defines at the top level is named api…, API_… (or is window.TUBES), so one pattern finds any
  // use of it elsewhere: such code would work in development and break in the page players get.
  const { listFiles } = require('../scripts/lib/page');
  const src = path.join(root, 'src'), read = (f) => fs.readFileSync(path.join(src, f), 'utf8'), AGENT = /\b(api[A-Z]\w*|API_[A-Z0-9_]+|TUBES)\b/;
  let n = 0;
  for (const f of listFiles(path.join(src, 'agent'))) {
    for (const m of read('agent/' + f).matchAll(/^(?:const|let|var|function|async function)\s+([A-Za-z_$][\w$]*)/gm)) { n++; assert.match(m[1], AGENT, `src/agent/${f}: top-level ${m[1]} is named api… or API_…`); }
  }
  assert.ok(n > 30, `found the agent's top-level names (${n})`);
  for (const f of listFiles(src).filter((f) => !f.startsWith('agent/'))) {
    const m = read(f).match(AGENT);
    assert.equal(m, null, `src/${f} names ${m && m[0]}, which only the development page defines`);
  }
});
})();

// ─── chrome-findability ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.nextFail=1e9;S.nextEvent=1e9";

test('Escape closes the window on top first: a window over the NOC dashboard, then the dashboard, then the city', () => {
  const { ev, dom, errors } = load();
  const w = dom.window, key = k => w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
  ev(start); ev("selectCity('fra');ACT.dash();ACT.keys()");
  assert.equal(ev("$('dash').hidden"), false); assert.equal(ev("$('modal').hidden"), false);
  key('Escape');
  assert.equal(ev("$('modal').hidden"), true, 'the window on top goes first');
  assert.equal(ev("$('dash').hidden"), false, 'the dashboard under it stays');
  key('Escape'); assert.equal(ev("$('dash').hidden"), true, 'then the dashboard');
  assert.ok(ev("!!UI.sel"), 'the city is still open');
  key('Escape'); assert.equal(ev("UI.sel"), null, 'then the city panel');
  // The same over the bank.
  ev("ACT.bank();ACT.keys()"); key('Escape');
  assert.equal(ev("$('modal').hidden"), true); assert.equal(ev("$('bankBox').hidden"), false);
  key('Escape'); assert.equal(ev("$('bankBox').hidden"), true);
  assert.deepEqual(errors, []);
});

test('every button in the HUD says what it is: text, or a tooltip and a name for screen readers', () => {
  const { ev, dom, errors } = load();
  ev(start);
  for (const b of dom.window.document.querySelectorAll('#hud button')) {
    const what = b.id || b.dataset.act + (b.dataset.args || '');
    if (b.querySelector('.lbl')) continue;   // a chip with its own caption
    if (/^\d×$/.test(b.textContent.trim())) continue;   // 1× 2× 4× 8× read as they are
    assert.ok(b.getAttribute('title'), `${what} has a tooltip`);
    assert.ok(b.getAttribute('aria-label'), `${what} has a name`);
  }
  // The speed chip is about time (and the NOC dashboard): How to play, sound and the NOC's own window are menu tiles.
  const sp = [...dom.window.document.querySelectorAll('#hud .speed button')].map(b => b.dataset.act);
  assert.deepEqual([...new Set(sp)], ['speed', 'dash', 'mute']);
  ev("ACT.menu()");
  for (const t of dom.window.document.querySelectorAll('#modalCard .mtile')) assert.ok(t.textContent.trim().length > 2, `${t.dataset.act} tile has a caption`);
  assert.deepEqual(errors, []);
});

test('Find a city: Down and Up move through the results and Enter takes the highlighted one', () => {
  const { ev, dom, errors } = load();
  const w = dom.window;
  ev(start); ev("findOpen()");
  const inp = w.document.getElementById('findIn'), key = k => inp.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
  inp.value = 'germany'; inp.dispatchEvent(new w.Event('input', { bubbles: true }));
  const want = ev("findCities('germany')"), on = () => [...w.document.querySelectorAll('#findList .findrow')].findIndex(r => r.classList.contains('on'));
  assert.ok(want.length > 2); assert.equal(on(), 0, 'the first result is highlighted');
  key('ArrowDown'); key('ArrowDown'); assert.equal(on(), 2);
  key('ArrowUp'); assert.equal(on(), 1);
  key('ArrowUp'); key('ArrowUp'); assert.equal(on(), 0, 'it stops at the top');
  key('ArrowDown'); key('Enter');
  assert.equal(ev("$('modal').hidden"), true);
  assert.equal(ev("UI.sel&&UI.sel.id"), want[1], 'Enter opened the highlighted city');
  // Typing again starts from the first result.
  ev("findOpen()"); const i2 = w.document.getElementById('findIn');
  i2.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  i2.value = 'amster'; i2.dispatchEvent(new w.Event('input', { bubbles: true }));
  i2.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.equal(ev("UI.sel&&UI.sel.id"), 'ams');
  assert.deepEqual(errors, []);
});

})();

// ─── csp ───────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The shipped page's Content Security Policy (scripts/lib/csp.js), a <meta> tag the build adds last: a static host may send
// no headers of ours. It must stop injected scripts and stray connections, and still allow everything the page really
// loads: its inline scripts, the workers, the service worker and its same-origin files.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { inlineScripts } = require('../scripts/lib/csp');
const { assemble } = require('../scripts/lib/page');

const ROOT = path.join(__dirname, '..');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'tubes-csp-'));
execFileSync(process.execPath, ['scripts/build.js'], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, OUT, VERSION: '1.2.3', BUILD_DATE: '2026-10-27' } });
const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
const ORIGIN = 'https://game.example';

const csp = () => {
  const m = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
  assert.ok(m, 'the built page has a Content-Security-Policy');
  return Object.fromEntries(m[1].split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
};
// A small CSP source matcher (CSP 3, the parts the policy uses): 'self', scheme sources, hosts with *. and :*, paths.
function allows(list, url) {
  const u = new URL(url, ORIGIN + '/'), o = new URL(ORIGIN);
  return list.some((s) => {
    if (s === "'self'") return u.host === o.host && (u.protocol === o.protocol || (o.protocol === 'https:' && u.protocol === 'wss:'));
    if (/^[a-z][a-z0-9+.-]*:$/.test(s)) return u.protocol === s;
    const m = /^(?:([a-z]+):\/\/)?(\*\.)?([^/:]+)(?::(\d+|\*))?(\/.*)?$/.exec(s);
    if (!m || s.startsWith("'")) return false;
    const [, scheme, wild, host, port, p] = m;
    if (scheme ? u.protocol !== scheme + ':' : u.protocol !== 'https:' && u.protocol !== 'wss:') return false;
    if (wild ? !u.hostname.endsWith('.' + host) : u.hostname !== host) return false;
    if (port !== '*' && (u.port || '') !== (port || '')) return false;
    return !p || (p.endsWith('/') ? u.pathname.startsWith(p) : u.pathname === p);
  });
}

test('csp: the built page carries a policy before anything it governs, and nothing loosens it', () => {
  const p = csp();
  const at = html.indexOf('http-equiv="Content-Security-Policy"');
  assert.ok(at < html.indexOf('<script') && at < html.indexOf('<link'), 'the tag comes before every script and link');
  assert.equal(html.match(/http-equiv="Content-Security-Policy"/g).length, 1);
  assert.deepEqual(p['object-src'], ["'none'"]);
  assert.deepEqual(p['base-uri'], ["'none'"]);
  assert.deepEqual(p['default-src'], ["'self'"]);
  assert.deepEqual(p['frame-src'], ["'none'"]);
  assert.deepEqual(p['form-action'], ["'none'"]);
  for (const k of ['style-src', 'font-src', 'img-src', 'default-src']) for (const bad of ['*', 'https:', 'http:']) assert.ok(!p[k].includes(bad), `${k} has no ${bad}`);
  for (const k of ['script-src', 'worker-src', 'connect-src']) for (const bad of ["'unsafe-inline'", "'unsafe-eval'", '*', 'https:', 'data:']) assert.ok(!p[k].includes(bad), `${k} has no ${bad}`);
  assert.ok(!p['script-src'].includes('blob:'), 'no script from a blob: in the page itself');
  assert.ok(!p['script-src'].some((s) => s === 'https://cdn.jsdelivr.net'), 'not all of jsDelivr: the counter\'s one file');
});

test('csp: every inline script of the finished page runs (by its hash), and no other inline script would', () => {
  const p = csp(), scripts = inlineScripts(html);
  assert.ok(scripts.length >= 1, 'the game');
  for (const s of scripts) assert.ok(p['script-src'].includes(`'sha256-${crypto.createHash('sha256').update(s, 'utf8').digest('base64')}'`), `hash of an inline script (${s.slice(0, 60)}…)`);
  assert.ok(scripts.some((s) => s.includes('APP_VERSION')), 'after the version was stamped');
  assert.equal(p['script-src'].filter((s) => s.startsWith("'sha256-")).length, scripts.length, 'nothing else');
});

test('csp: it allows what the page loads and connects to, and nothing else', () => {
  const p = csp();
  for (const bad of ['https://cdn.jsdelivr.net/npm/evil@1/x.js', 'https://evil.example/x.js', 'blob:https://game.example/1', 'data:text/javascript,1']) assert.ok(!allows(p['script-src'], bad), `no script ${bad}`);
  for (const u of ['/sw.js', 'blob:https://game.example/0f8e']) assert.ok(allows(p['worker-src'], u), `worker ${u}`);
  assert.ok(allows(p['connect-src'], '/version.json'), 'its own version file');
  assert.deepEqual(p['connect-src'], ["'self'"], 'and no other server');
});

test('csp: styles, fonts and images the page loads are allowed, and no other host', () => {
  const p = csp(), page = fs.readFileSync(path.join(ROOT, 'src', 'index.html'), 'utf8');
  const links = [...page.matchAll(/<link\s[^>]*>/g)].map((m) => ({ rel: /rel="([^"]+)"/.exec(m[0])[1], href: (/href="([^"]+)"/.exec(m[0]) || [])[1] }));
  const sheets = links.filter((l) => l.rel === 'stylesheet'), icons = links.filter((l) => /icon/.test(l.rel));
  assert.ok(icons.length);
  for (const l of sheets) assert.ok(allows(p['style-src'], l.href), `stylesheet ${l.href}`);
  for (const l of icons) assert.ok(allows(p['img-src'], l.href), `icon ${l.href}`);
  for (const l of links.filter((x) => x.rel === 'manifest')) assert.ok(allows(p['default-src'], l.href), `manifest ${l.href}`);
  assert.ok(allows(p['font-src'], '/fonts/nunito-latin.woff2'), 'our own font files');
  assert.ok(!allows(p['font-src'], 'https://fonts.gstatic.com/s/nunito/v26/abc.woff2'), 'and no other host\'s');
  // Every url() in the styles is a data: URL (the select arrow) or one of our font files; the share card is a canvas data: URL.
  const css = fs.readdirSync(path.join(ROOT, 'src', 'styles')).map((f) => fs.readFileSync(path.join(ROOT, 'src', 'styles', f), 'utf8')).join('\n');
  const urls = [...css.matchAll(/url\(\s*["']?([^"')]+)/g)].map((m) => m[1]);
  assert.ok(urls.length && urls.every((u) => u.startsWith('data:') || /^\/fonts\/[a-z0-9-]+\.woff2$/.test(u)), 'styles load no other file');
  for (const u of urls.filter((x) => x.startsWith('/fonts/'))) assert.ok(fs.existsSync(path.join(ROOT, 'site', u)), `${u} is in site/`);
  assert.ok(p['img-src'].includes('data:'), 'data: images (the share card, the select arrow)');
  for (const [k, u] of [['img-src', 'https://evil.example/p.gif'], ['style-src', 'https://evil.example/x.css'], ['font-src', 'https://evil.example/f.woff2'], ['font-src', 'data:font/woff2;base64,AA'], ['default-src', 'https://evil.example/']])
    assert.ok(!allows(p[k], u), `no ${k} ${u}`);
});

// A new kind of request in the game needs a look at the policy: this list is what the policy above was checked against.
test('csp: the page makes no request of a kind the policy was not checked for', () => {
  const kinds = new Map();
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else for (const m of fs.readFileSync(f, 'utf8').matchAll(/\b(fetch|new WebSocket|new Worker|new SharedWorker|importScripts|sendBeacon|new EventSource|XMLHttpRequest|serviceWorker\.register|new Function)\s*\(/g)) kinds.set(m[1], (kinds.get(m[1]) || 0) + 1); } };
  walk(path.join(ROOT, 'src', 'game'));
  assert.deepEqual([...kinds.keys()].sort(), ['fetch', 'new Worker', 'serviceWorker.register'], 'fetch (the version file), blob workers, the service worker');
  // Images, frames, forms and media: only the share card's <img> (a data: URL) and the optic count form (handled in the page).
  const tags = new Map(), walk2 = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk2(f); else for (const m of fs.readFileSync(f, 'utf8').matchAll(/<(img|iframe|frame|form|video|audio|embed|object|source|image)\b|\b(new Image|new Audio|new FontFace)\s*\(/g)) { const k = m[1] || m[2]; tags.set(k, (tags.get(k) || 0) + 1); } } };
  walk2(path.join(ROOT, 'src', 'game'));
  assert.deepEqual([...tags.keys()].sort(), ['form', 'img']);
  assert.match(fs.readFileSync(path.join(ROOT, 'src', 'game', '93-ui', '75-optic-counts.js'), 'utf8'), /closest\('form\.optic-count'\);if\(!f\)return;e\.preventDefault\(\)/, 'the form never submits (form-action \'none\')');
});

test('csp: the development page has none (npm run dev adds scripts of its own)', () => {
  // That the build carries no agent code is tests/site.test.js.
  assert.doesNotMatch(assemble({ dev: true }).html, /Content-Security-Policy/);
});
})();

// ─── pages ─────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The game is plain static files from one origin (docs/adr/0001-static-files-one-origin.md). These tests make
// sure every build stays something any static host serves as it is.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'tubes-pages-'));
execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, stdio: 'pipe', env: { ...process.env, OUT, VERSION: '1.2.3', BUILD_DATE: '2026-10-27' } });

const files = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((e) => {
  const r = path.posix.join(rel, e.name);
  return e.isDirectory() ? files(dir, r) : [{ r, e }];
});
const built = files(OUT);
const read = (f) => fs.readFileSync(path.join(OUT, f), 'utf8');

// Files that only mean something to other hosts or to a server. On Pages they would be served as plain
// files (or ignored), so their presence means someone is designing for a different host.
const FOREIGN = /(^|\/)(_redirects|_headers|\.htaccess|netlify\.toml|vercel\.json|wrangler\.toml|firebase\.json|staticwebapp\.config\.json|now\.json|app\.yaml|Procfile|Dockerfile|nginx\.conf|server\.js|package\.json)$|\.(php|py|rb|cgi)$/;

test('pages: the repository has no hosting configuration for anywhere else', () => {
  for (const f of fs.readdirSync(root)) assert.doesNotMatch(f, /^(netlify\.toml|vercel\.json|wrangler\.toml|firebase\.json|staticwebapp\.config\.json|now\.json|app\.yaml|Procfile|Dockerfile|_redirects|_headers)$/, `${f} configures another host`);
});

test('pages: every local file the site refers to is in the build', () => {
  const html = read('index.html');
  const refs = new Set();
  for (const m of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) refs.add(m[1]);
  for (const m of read('sw.js').matchAll(/'(\/[^']*)'/g)) refs.add(m[1]);
  for (const i of JSON.parse(read('site.webmanifest')).icons || []) refs.add(i.src);
  const local = [...refs].filter((u) => !/^(https?:|data:|mailto:|#|\$\{|javascript:)/.test(u) && !u.includes('${') && !u.includes("'+"));
  assert.ok(local.length >= 5, 'found the local references');
  for (const u of local) {
    const p = u.split(/[?#]/)[0].replace(/^\//, '') || 'index.html';
    assert.ok(fs.existsSync(path.join(OUT, p)), `${u} resolves inside the build`);
  }
  // Same origin for code and looks: no script, stylesheet or font comes from another host (see the ADR).
  for (const m of html.matchAll(/<script[^>]*\bsrc="(https?:[^"]+)"/g)) assert.fail(`page loads a script from ${m[1]}`);
  for (const m of html.matchAll(/<link[^>]*rel="(?:stylesheet|preload)"[^>]*href="(https?:[^"]+)"/g)) assert.fail(`page loads ${m[1]}`);
});

test('pages: the build carries no agent code, and is the page assembled without it', () => {
  // src/agent/ (the facade the MCP server drives) is development-only: one line in src/index.html, expanded by
  // the dev server and the MCP server, never by the build (docs/adr/0004-dev-only-code.md).
  const html = read('index.html');
  assert.doesNotMatch(html, /@include/, 'no include marker survives');
  for (const n of ['TUBES', 'API_CMD', 'API_DOMAINS', 'apiCall', 'apiDispatch']) assert.doesNotMatch(html, new RegExp(`\\b${n}\\b`), `${n} is not shipped`);
  // That this page boots and plays without it: the English run of the shipped-page test below.
});

})();

// ─── service-worker ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The service worker (site/sw.js) run for real against a mocked cache and network: the offline copy of the game page
// is only ever the game page itself, so a mistyped address opened online can't leave a 404 behind for offline play.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function worker() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'site', 'sw.js'), 'utf8');
  const store = new Map(), L = {}, kept = [];
  const key = (k) => (typeof k === 'string' ? k : new URL(k.url).pathname);
  const cache = { put: async (k, r) => { store.set(key(k), r); }, match: async (k) => store.get(key(k)), addAll: async () => {} };
  const net = { online: true };
  const res = (body, status, type = 'basic') => ({ ok: status >= 200 && status < 300, status, type, body, clone() { return res(body, status, type); } });
  const g = {
    self: { addEventListener: (t, f) => { L[t] = f; }, clients: { claim() {} }, skipWaiting() {} },
    location: new URL('https://game.example/sw.js'),
    caches: { open: async () => cache, match: async (k) => store.get(key(k)), keys: async () => [] },
    fetch: async (req) => {
      if (!net.online) throw new TypeError('offline');
      const p = new URL(req.url).pathname;
      return p === '/site.webmanifest' ? res('MANIFEST', 200) : p === '/' || p === '/index.html' ? res('GAME', 200) : p === '/llms.txt' ? res('LLMS', 200) : p === '/down' ? res('OUTAGE', 503) : res('404 PAGE', 404);
    },
    URL, Response: { error: () => res('', 0, 'error') },
  };
  new Function(...Object.keys(g), src)(...Object.values(g));
  const go = async (p, mode = 'navigate') => {
    let out;
    L.fetch({ request: { method: 'GET', url: 'https://game.example' + p, mode }, respondWith: (x) => { out = x; }, waitUntil: (x) => kept.push(x) });
    const r = await out;
    await Promise.all(kept);
    return r && r.body;
  };
  return { go, net, store };
}

test('only the game page becomes the offline copy: a 404, a text file or an outage page never replace it', async () => {
  const w = worker();
  assert.equal(await w.go('/'), 'GAME');
  for (const p of ['/typo', '/llms.txt', '/down']) await w.go(p);
  w.net.online = false;
  assert.equal(await w.go('/'), 'GAME', 'offline, the game still starts');
});

test('background refreshes are kept alive until stored (waitUntil)', async () => {
  const w = worker();
  await w.go('/site.webmanifest', 'cors');
  assert.ok(w.store.has('/site.webmanifest'), 'stored once the worker is allowed to finish');
});

})();
