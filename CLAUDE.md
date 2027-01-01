# World Wide Wires: notes for Claude

A cartoon browser game about building the internet, started from
[Series of Tubes](https://github.com/fjaeckel/seriesoftubes) 5.22.0. It is one static page with no
framework. Its source is many small files in `src/` (`src/styles/*.css`, `src/game/**/*.js`, the shell
`src/index.html`); the build pastes them together, in path order, into a single `index.html`. Static
files (icons, fonts, service worker) live in `site/`. `src/agent/` (the facade the MCP server plays
through) goes into the development page only, never into the page players get, and nothing in
`src/game/` may use it (`docs/adr/0004-dev-only-code.md`).

Read these before larger changes:

- `docs/ARCHITECTURE.md`: where the code is, and how a day of simulation runs.
- `docs/adr/`: decisions that are settled (static files from one origin; one page assembled at build).
- `.claude/skills/`: step-by-step procedures (`edit-the-game`, `add-strings`, `write-tests`,
  `performance`).
- `.claude/skills/gameplay-rules/`: the game's design rules (W1, N3, F2…), each enforced by
  `tests/gameplay-rules.test.js`; run it before changing cities, networks, cables or balance.

## Commands

```bash
npm ci                       # once: installs jsdom for the tests
npm run dev                  # play while developing: http://localhost:8080, reloads on save
npm test                     # node:test + jsdom, the fast tier (every tests/*.test.js but *.slow)
npm test -- --slow           # the slow tier: played games, fuzzing, routing equivalence, timing
node scripts/i18n-check.js   # must report 0 missing, 0 unused, 0 broken
node scripts/i18n-add.js FILE.json   # add, change or remove text (see `add-strings`)
node scripts/big-network.js  # writes the big save used for speed (npm run perf -- --huge)
npm run build                # builds _site/
npm run serve                # build and serve the production site locally
npm run perf -- --base-ref origin/main             # speed against main (see `performance`)
npm run mcp                  # the game as a local MCP server for AI clients (docs/MCP.md)
```

## What the game is

These decide when something is unclear.

1. If the head of a billion-dollar network company wouldn't spend a minute on it, the player never has
   to click it. The bigger you are, the less you manage.
2. Progress comes from doing, never from waiting. Paused means paused: no deadline, counter or crisis
   runs while the clock is stopped.
3. Nothing pops up over the map by itself. The only exception is a huge crisis: one banner at the top.
4. Automation never makes random mistakes; when it cannot do a job it says why in one sentence. The
   player can always take over, and hand back with one click.
5. Plain words first, the real term next to them. No text that explains the screen.
6. Computer only, English only, single player, light only. It fits a window of 1312 by 700 without
   scrolling the page. Text is at least 13 px (running text 16 px) with a contrast of 4.5 to 1.
7. A list, and a page of its own for each entry: no list with the open entry beside it. Controls in
   one row have the same height. No native `<select>`.
8. Keep the cartoon look and the pun names.

Much of today's code predates these (phone layouts, pop-up toasts, side panels). It is replaced screen
by screen: do not extend it for phones.

## Hard rules

- **One static page, one origin.** The game asks nothing of any server but the one its page came from:
  no CDN, counter, API, font or update check elsewhere. `tests/no-outside.test.js` and the page's
  Content Security Policy hold it. No backend: if a feature seems to need one, redesign it.
- **No runtime cost for structure.** Organise code into files under `src/` freely, but never in a way
  that adds requests or work to page load or to the game loop.
- **Our own saves load for good.** The save format is `world-wide-wires`, format 1. Every save of it
  loads in every later version (`tests/saves.test.js`, whose fixture is never regenerated). A new state
  field gets a default in `newGame()` and a check in `sanitize()`; a renamed field is carried over
  there. Saves of Series of Tubes are not loaded, and its browser storage is never read or deleted.
- **Never trust saved or imported state:** anything read from `S` that came from a save has been
  checked in `sanitize()`.
- **Speed is measured.** Every change to `src/` or `site/` is compared with `main`
  (`npm run perf -- --base-ref origin/main`, and `--huge` for anything in the day or routing).
  Anything slower needs a reason or a fix.
- **Tests only where breaking something has a real consequence:** saves, outside calls, the pop-up
  rule, and the game rules in `gameplay-rules`. One test of the behaviour beats five variants; no
  wording, layout or timing pins. Tests are seeded.
- **Names are puns.** No real company names for networks, vendors, cables, banks, data centers or
  exchanges. Real conference names (NANOG, RIPE, DENOG) are fine. Find a real pun, or keep the plain
  word.
- **Easter eggs stay secret:** never mention hidden jokes in commit messages or the CHANGELOG.
- **Every player-facing string goes through a label:** `tr('area.label')`, `trn('area.label', n)`,
  `N_('area.label')` for anything stored in a save. The English is in `src/i18n/en.js`, added with
  `scripts/i18n-add.js`.
- **Git:** work on a branch, into `main` through a pull request. Small conventional commits, as the
  person running the session (their own `git config`; never set or override it). No
  `Co-Authored-By`, session links or other credit to an AI or a tool. Never a pull request or push to
  Series of Tubes.
- **This repository is public.** No secrets, personal saves or private planning notes in it. CI runs on
  GitHub's own runners with read-only permissions.
- **CHANGELOG:** plain English, written for players, one bullet per change.

## Style of the code

- Dense JavaScript in small topic files under `src/game/` (see `edit-the-game`): a new feature gets
  its own `NN-name.js` in the folder of its topic, actions go in the matching
  `src/game/90-actions/*.js`. All files share one top-level scope; top-level values may only use
  top-level values from earlier files. Match the surrounding style: short helper names, arrow
  functions, template-literal HTML, no new dependencies.
- Lists people add to (cities, cables, networks, the dictionary) are one entry per line; id-keyed
  objects and the dictionary stay sorted.
- UI is rebuilt from state: change `S`, then call `after()` (recompute, check goals, re-render, save).
  Buttons are `btn(label, actName, args, cls, disabled)`, which dispatch to `ACT[actName](args)`
  through `data-act`/`data-args`.
- Keep comments short and about why.

## Tone

Friendly, nerdy and accurate underneath the jokes. Mechanics follow how networks really work
(95th-percentile billing, peering policies, LAGs, DWDM reach, route leaks, RPKI) and then exaggerate
for fun. When unsure how something works in real life, look it up before modelling it.
