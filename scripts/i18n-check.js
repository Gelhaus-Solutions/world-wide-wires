#!/usr/bin/env node
// Checks the game's text. Text is keyed by label: tr('area.some_label') in src/ and data-i18n="…"
// (data-i18n-aria-label, data-i18n-title) in src/index.html, with the text in src/i18n/en.js.
//
//   node scripts/i18n-check.js [--summary FILE] [--fix]
//
// Every label the code uses is defined, every defined label is used, labels look like `area.words`, the text left
// in the static markup matches en.js, and the dictionary is sorted, one entry per line (--fix sorts it).
const fs = require('node:fs');
const D = require('./lib/dict');
const { CALL } = require('./legacy/labels');

// The development page: it has every label, the agent's (src/agent/) too.
const page = () => require('./lib/page').assemble({ dev: true }).html;
const LABEL = /^[a-z0-9_]+(\.[a-z0-9_]+)+$/;

// The bodies of the page's bare <script> tags. Our own assembled page, so a plain search is enough.
function inlineScripts(html) {
  const out = [];
  for (let i = html.indexOf('<script>'); i >= 0; i = html.indexOf('<script>', i)) {
    const end = html.indexOf('</script>', i += 8);
    if (end < 0) break;
    out.push(html.slice(i, end)); i = end;
  }
  return out;
}

// The labels the game uses, with problems in how they are used.
function sourceLabels(html) {
  const labels = new Set(), problems = [];
  const scripts = inlineScripts(html).join('\n');
  for (const m of scripts.matchAll(CALL)) {
    const l = m[2].slice(1, -1);
    if (!LABEL.test(l)) problems.push(`${m[1]}(${m[2].slice(0, 60)}…): not a label like 'area.some_words'`);
    else labels.add(l);
    if (m[1] === 'trn' && m[3]) problems.push(`trn(${m[2]}, ${m[3].slice(0, 30)}…): plurals take one label, trn('area.label', n)`);
  }
  // A label the build cannot see (a bare string, not the first argument of tr/trn/N_) would not be shrunk
  // along with its dictionary entry, and would show as raw text in the shipped game.
  const code = scripts.replace(/\(window\.I18N=window\.I18N\|\|\{\}\)\.en=\{[\s\S]*?\n\};\n/, '');
  const seen = new Set();
  for (const m of code.matchAll(CALL)) seen.add(m.index + m[0].indexOf(m[2]));
  for (const m of code.matchAll(/(['"\x60])([a-z0-9_]+(?:\.[a-z0-9_]+)+)\1/g)) {
    if (!seen.has(m.index) && /_|\.[a-z]+\./.test(m[2]) && !/\.(js|json|html|css|png|svg|es)$/.test(m[2])) problems.push(`label ${m[2]} outside tr()/trn()/N_(): wrap it in N_() so the build can see it`);
  }
  const { JSDOM } = require('jsdom');
  const doc = new JSDOM(html).window.document;
  const markup = [];
  for (const el of doc.querySelectorAll('[data-i18n]')) markup.push([el.dataset.i18n, el.textContent, 'text']);
  for (const a of ['aria-label', 'title']) for (const el of doc.querySelectorAll(`[data-i18n-${a}]`)) markup.push([el.getAttribute(`data-i18n-${a}`), el.getAttribute(a), a]);
  for (const el of doc.querySelectorAll('[aria-label]:not([data-i18n-aria-label]),[title]:not([data-i18n-title])')) {
    if (!el.closest('noscript')) problems.push(`<${el.tagName.toLowerCase()} ${el.hasAttribute('title') ? 'title' : 'aria-label'}="…"> in the markup has no data-i18n-${el.hasAttribute('title') ? 'title' : 'aria-label'} label`);
  }
  for (const [l] of markup) LABEL.test(l) ? labels.add(l) : problems.push(`data-i18n="${l}": not a label`);
  return { labels, markup, problems };
}

const forms = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? [v.one, v.other] : [v]);
// Entries that are empty, or a plural without both forms.
const brokenEntries = (dict) => Object.entries(dict).filter(([, v]) => forms(v).some((x) => typeof x !== 'string' || !x.trim())).map(([l]) => l);

// The English dictionary against the code.
function checkEnglish(src, en) {
  const out = [...src.problems];
  for (const l of src.labels) if (!(l in en)) out.push(`label used but not in src/i18n/en.js: ${l}`);
  for (const l of Object.keys(en)) {
    if (!src.labels.has(l)) out.push(`in src/i18n/en.js but never used: ${l}`);
    if (!LABEL.test(l)) out.push(`not a label like 'area.some_words': ${l}`);
  }
  for (const [l, text, where] of src.markup) {
    if (typeof en[l] === 'string' && en[l] !== text) out.push(`markup ${where} for ${l} says ${JSON.stringify(text)}, en.js says ${JSON.stringify(en[l])}`);
  }
  for (const l of brokenEntries(en)) out.push(`empty or malformed English: ${l}`);
  if (!D.tidy('en')) out.push('src/i18n/en.js is not sorted one entry per line: run npm run i18n:fix');
  return out;
}

module.exports = { brokenEntries, sourceLabels };

if (require.main === module) {
  if (process.argv.includes('--fix')) { const { header, dict } = D.read('en'); D.write('en', dict, header); }
  const en = D.read('en').dict;
  const problems = checkEnglish(sourceLabels(page()), en);
  console.log(`en.js: ${Object.keys(en).length} labels, ${problems.length} problems`);
  for (const p of problems) console.log(`  ${p}`);
  process.exit(problems.length ? 1 : 0);
}
