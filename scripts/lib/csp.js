// The game page's Content Security Policy, as a <meta> tag the build writes into the shipped page (a static
// host may send no headers of ours, so a tag is the only way; docs/adr/0001-static-files-one-origin.md). Nothing is loaded from or sent to
// any server but the one the page came from, and only the page's own inline scripts run.
//   script-src   'self' and a sha256 for each inline script of the finished page
//   worker-src   'self' (the service worker) and blob: (the routing and cable workers are made from the page's code)
//   default-src  'self': anything not named below (connections, the manifest, media) from the site only
//   style-src    'self', 'unsafe-inline' (style attributes and the page's <style> are everywhere; styles run no code)
//   font-src     'self' (our own font files, site/fonts/)
//   img-src      'self' (icons) and data: (the share card, inline SVG in CSS)
//   object-src, frame-src, form-action 'none' (no plugin, no frame; the one form is handled in the page), base-uri 'none'
// The hashes must be taken from the final page, so the build adds the tag last (scripts/build.js).
const crypto = require('node:crypto');

// Inline scripts the browser runs: no src, and no type or a JavaScript one (JSON-LD is data, never run or checked).
function inlineScripts(html) {
  const out = [];
  for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script[^>]*>/gi)) {
    const attrs = m[1] || '';
    if (/\ssrc\s*=/i.test(attrs)) continue;
    const type = /\stype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs);
    if (type && !/^(text|application)\/(javascript|ecmascript)$|^module$/i.test(type[1])) continue;
    out.push(m[2]);
  }
  return out;
}
const sha = (s) => `'sha256-${crypto.createHash('sha256').update(s, 'utf8').digest('base64')}'`;

function policy(html) {
  return [
    "default-src 'self'",
    `script-src 'self' ${[...new Set(inlineScripts(html).map(sha))].join(' ')}`,
    "worker-src 'self' blob:",
    "connect-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data:",
    "object-src 'none'",
    "frame-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
  ].join('; ');
}

// The page with the tag right after <meta charset>, before anything it governs.
function withCsp(html) {
  if (/http-equiv="Content-Security-Policy"/i.test(html)) throw new Error('the page already has a Content-Security-Policy');
  const tag = `<meta http-equiv="Content-Security-Policy" content="${policy(html)}">`;
  const at = /<meta charset="utf-8">\n/i.exec(html);
  if (!at) throw new Error('no <meta charset="utf-8"> to put the Content-Security-Policy after');
  return html.slice(0, at.index + at[0].length) + tag + '\n' + html.slice(at.index + at[0].length);
}

module.exports = { policy, withCsp, inlineScripts };
