# Contributing to World Wide Wires

The game is one static page with no framework. Its source is split into small files under `src/`
(styles in `src/styles/`, the game script in `src/game/`), which the build joins, in path order, into
a single `index.html`. Static files live in `site/`.

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

```bash
npm ci                       # installs the test packages
npm run dev                  # http://localhost:8080, reloads when you save a file
npm test                     # the fast tests must pass
node scripts/i18n-check.js   # no missing or unused text
npm run build                # writes the finished site to _site/
```

Where things are, and how a day of the simulation runs: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

- Put a new feature in its own file in the folder of its topic; new files in `src/` are picked up
  by themselves. Actions go in the matching file in `src/game/90-actions/`.
- Lists (cities, cables, networks) take one entry per line; id-keyed tables stay sorted.
- Text is keyed by labels (`tr('area.label')`, English in `src/i18n/en.js`); add it with
  `node scripts/i18n-add.js`.
- Speed is measured: `npm run perf -- --base-ref origin/main`.
- Company names are puns, never real ones.
