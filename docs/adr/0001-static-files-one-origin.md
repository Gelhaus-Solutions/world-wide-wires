# ADR 0001: Static files from one origin

- Status: accepted
- Date: 2026-12-31

## Decision

The game is a set of plain static files served from one origin. It has no server code, and it asks
nothing of any server but the one its page came from.

Where it is hosted is not decided here. It has to work on any host of static files, so it relies on no
custom HTTP headers, rewrites or server-side features.

## Consequences

- **The build is the place for work.** Anything clever (assembling the page from `src/`, stamping the
  version, baking release notes) happens in `scripts/build.js`. See
  [ADR 0002](0002-one-page-assembled-at-build.md).
- **Same origin for everything the game loads:** the page, the fonts (`site/fonts/`), icons and the
  service worker. No CDN, no third-party API, no counter.
- **The Content Security Policy is a `<meta>` tag** the build adds last (`scripts/lib/csp.js`): inline
  scripts by hash, everything else from `'self'`, with `data:` images and `blob:` workers.
- **`tests/no-outside.test.js` guards it:** the policy, what the built files point at, and every request
  made while playing.
- **Tools are not hosting.** `npm run dev` and the MCP server run on a developer's own machine; their
  code stays out of the build ([ADR 0004](0004-dev-only-code.md)).
