# Architecture

World Wide Wires is a static web game: files served from one origin, no server
([ADR 0001](adr/0001-static-files-one-origin.md)). Its source is split into many small files under `src/`;
the build joins them into **one self-contained `index.html`** (one inline `<style>`, one inline
`<script>`) ([ADR 0002](adr/0002-one-page-assembled-at-build.md)).

```
src/                         the game page, in pieces
  index.html                 shell: <head>, static markup, the @include lines
  i18n/en.js                 the English for every label → inlined at the top of the page's <script>
  styles/NN-*.css            → pasted into the page's <style>, in path order
  game/NN-area/NN-*.js       → pasted into the page's <script>, in path order
  agent/NN-*.js              → the agent facade the MCP server drives: development page only (@include-dev)
site/                        static files copied to the build as they are (icons, fonts, sw.js…)
scripts/lib/page.js          the assembler: <!-- @include DIR --> → every file under src/DIR, sorted;
                             <!-- @include-dev DIR --> the same, in the development page only
scripts/build.js             _site/ = site/ + the assembled page, version-stamped, release notes baked in
```

Because the partials are concatenated into one classic script, they share one top-level scope, just as
when they were one file: `S`, `CITY` or `compute()` are visible everywhere, function declarations are
hoisted across files, and top-level statements run in path order. Find code by name
(`grep -rn "function compute(" src/game`); the folders follow the game's layers:

| Folder under `src/game/` | What lives there |
| --- | --- |
| `00-core/` | `tr()`/`trn()`/`N_()` and the dictionary; version and release notes |
| `10-catalog/` | Prices and gear: POP and port costs, routers (`RG`), supply chain, port slots, dark fiber systems and optics (`OPT`), reach and subsea upgrades |
| `20-world/` | Map projection, landmasses, coastline, city coordinates (`CITY_LL`), `CITIES`, `CABLES`, land route lengths (`LAND_KM`, generated) |
| `30-networks/` | Other ASes (`NETS`), rival exchanges (`XIX`), the long tail, traffic shares (`NSH`) |
| `40-progress/` | Customer types (`BIZ_T`), `LEVELS` and their requirements, `GOALS`; the per-save ruleset (`S.rules`, `rule()`, `PRESETS`, `chaosMul()`, `leadDays()`) |
| `50-state.js` | The globals `S`, `R`, `UI`; `emptyR()` |
| `60-features/` | One file per system: banks, `newGame()` and `beginGame()`, conferences, the tutorial, the charters, supplier terms, fiber and capacity markets, the sales desk, traceroute, the share card, device transfer, standing orders (`S.ops`, run from `dayTick()`), and the service quality tests of the higher customer levels |
| `70-rules/` | Formatting helpers and market rules: exchanges, PNIs, the peering desk (requests answered by policy), peering policy and snubs, DE-KICKS, sold-out routes, hot ports and the Tier 1/2/3 rank |
| `80-simulation/` | Dijkstra, RouteScript, where a DDoS flood goes (`ddosLoad()`/`ddosAfter()`, called by `compute()`), `compute()`, monthly prices, `sanitize()`/`migrate()`, customer requirements, events, the customer lifecycle (contracts, renewals, the bandwidth market, why customers leave), geography pricing and latency, second sites and service |
| `85-incidents/` | `addInc()`, DDoS attacks and scrubbing, `failureRun()`/`fireFailure()`, `clearInc()`, `fireEvent()`, the chaos monkey, faults of branched cables and cable ships (voyages in `S.fleet`, drawn by `96-map/88-cable-ships.js`) |
| `88-days/` | `dayTick()`, new offers, badges, `checkGoals()` |
| `90-actions/` | The `ACT` map, one file per area (`const ACT` in `10-interface.js`, `Object.assign(ACT,…)` in the rest), and their helpers |
| `91-save.js`, `92-audio.js` | Save, export and import; sound effects |
| `93-ui/` | DOM helpers (`$`, `btn`, `morph`), the phone tab bar, install pitch, HUD, left panel, city and link panels, decommissioning |
| `94-dashboard/` | Level progress, where to meet a network, customers and connections overviews, the NOC dashboard and its own window for a second display, the bank |
| `95-modals/` | Where messages go (answer, diary, paper, map mark, banner), the desk and the admin panel, modals, title screen, what's new, help, the link and own-cable modals |
| `96-map/` | The canvas: resize, land and clouds, settings, level of detail, link geometry, how each tube looks, the WebGL map (the default, 2D as fallback: context, background, tubes, and the sprite atlas cities, labels and markers are drawn from, in 2D too), `draw()`, the world layer, cities, input and click delegation |
| `99-loop.js` | `frame()` and `boot()` |

`src/styles/` holds the CSS the same way: base, fonts, HUD, drawers, modal, segments, tablet, then phone, then the desk.

`src/agent/` is the agent facade (`window.TUBES`): the typed commands, reads and screens the MCP server plays
through. It is assembled into the **development page** only (`npm run dev`, the MCP server, tests that ask for it);
the page players get never has it ([ADR 0004](adr/0004-dev-only-code.md)). Its top-level names all start with
`api`/`API_`, and nothing outside `src/agent/` may use them. Where it must reach into the game (agent mode in the
player's tab locks the clock and draws its badge and Settings section), the game offers `HOOKS` and the flag
`UI.clockLocked` (`50-state.js`), empty and false in the page players get, and `runClock(dt)` (`99-loop.js`).

Rules for the source (checked by the assembler): files are named
`NN-lower-case.js`/`.css`, end with a newline and never close their `<script>`/`<style>`; top-level code
may only use top-level values from earlier files; tables people add to have one entry per line, the
id-keyed ones sorted. New features get their own file in the right folder (`edit-the-game` skill).
Development runs on `npm run dev` (assembles the development page on every request, reloads on save);
`npm run page -- -o FILE` writes the page players get, `npm run page -- --source --dev -o FILE` the development page.

## Other files

| Path | What it is |
| --- | --- |
| `src/i18n/en.js` | The English: label → text, one entry per line, sorted; inlined into the page |
| `site/sw.js` | Service worker: network-first for pages, stale-while-revalidate for assets. Cache name is stamped with the version |
| `site/site.webmanifest`, icons, `404.html` | The installable app's files, copied as they are |
| `scripts/lib/page.js` | Assembles the page from `src/` (also from a git ref with `--ref`, for performance baselines) |
| `scripts/lib/compile-labels.js` | Shrinks labels to short ids in the shipped page |
| `scripts/build.js` | Builds `_site/`: copies `site/`, writes the page, stamps `__VERSION__`/`__BUILD_DATE__`, bakes release notes, writes `version.json` |
| `scripts/dev.js` | `npm run dev`: development server (loopback unless `--host`), serving the development page and hosting the agent relay |
| `scripts/test.js` | `npm test`: runs every `tests/*.test.js` |
| `scripts/release-notes.js` | Extracts a version's CHANGELOG bullets |
| `scripts/perf-bench.js`, `perf-browser.js`, `perf-stats.js` | Big-network benchmark, base against head, headless and in Chromium, with a significance test per row |
| `scripts/big-network.js`, `scripts/lib/big-network.js` | Writes the big save (`tests/fixtures/huge-network.json`): a POP in every city, healthy and earning, the same every time |
| `scripts/gpu-bench.js`, `scripts/lib/gpu-bench-client.js` | `npm run bench:gpu -- --save FILE`: the map in your own browser on your own graphics card, 2D against WebGL, scenario by scenario; the table shows in the page and in the terminal |
| `scripts/mcp.js`, `scripts/lib/mcp-game.js`, `scripts/lib/mcp-headless.js`, `src/agent/` | The game as a local MCP server, on the official SDK over stdio or HTTP: typed tools to play, inspect and debug it from an AI client, headless or in the player's own tab ([MCP.md](MCP.md)) |
| `scripts/agent/relay.js`, `scripts/lib/mcp-browser.js`, `scripts/lib/relay-client.js` | The agent relay `npm run dev` hosts at `/agent`, and the MCP server's side of it: how a tool reaches the game in the player's tab |
| `scripts/land-routes.js`, `scripts/lib/land-grid.js` | Land routes (#527): the grid over the coastline and the shortest land path between every two cities of one landmass, written into `src/game/20-world/68-land-routes.js` (`--check` says whether it is current) |
| `scripts/i18n-check.js`, `scripts/i18n-add.js`, `scripts/lib/dict.js` | The label check and dictionary order; adding, renaming and removing entries |
| `tests/harness.js` | Loads the assembled page in jsdom with a seeded `Math.random` and a fake canvas: the players' page, or the development page with `{agent: true}`. The page's scripts run straight in the window (jsdom's parser is slow on 2 MB of script) |
| `scripts/test.js`, `tests/durations.json` | Runs the tests, every file in its own process; splits them into parts of equal time for CI (`--plan`, `--shard`) by each file's seconds, which CI refreshes after every run on `main` |
| `.github/workflows/ci.yml` | Tests (split over 4 runners) and build on every pull request and push to `main`; nothing is published or deployed |
| `docs/adr/` | Decisions: static files from one origin (0001), one page assembled at build (0002), text by label (0003), development-only code (0004) |

## Globals

- **`S`**: the whole saved game (one JSON object). Cash, day, POPs, links, transit,
  IX ports, PNIs, caches, customers (`biz`), offers, incidents (`inc`), live events
  (`ev`), stats, settings. Saved to `localStorage` key `ww-save-v1:<slot>` (one per network, see below).
- **`R`**: results of the last `compute()`: per-link load, per-exit use, served and
  demanded traffic, reach, costs and revenue. Never saved; always rebuilt.
- **`UI`**: view state (selection, open tabs, speed, confirmations). Not game state.
- **`cam`**: map camera (x, y, zoom).

Lookup tables built at load: `CITY[id]`, `NET[id]`, `CABLE`, `FAB`, `BIZ_T`, `REQS`.

Cables: a flat cable in `CABLES` lists city pairs with their waypoints. A branched cable (a trunk with legs split
off at branching units on the seabed) also lists `bu` and `segs`, and its pairs follow the segments. `CABLE_PAIRS`,
`CABLE_SEGS` and `BUS` are built from them in `20-world/60-cables.js`. What one cut takes out is a "cut unit"
(`20-world/65-cut-units.js`): a segment of a branched cable, a whole flat cable, or a trench. Code that asks whether a
cut hits a link uses `cutHits(l, ref)`, and code that asks what a link shares with another uses `linkUnits(l)` (or
`srlgsOf(l)`, which adds fabric providers), never `l.trench` alone. Incidents saved with a whole-cable ref keep working.
Your own cables are systems in `S.cabsys` (`95-modals/82-own-systems.js`): landings along a trunk, branching units, and
segments; each route is an ordinary dark fiber link with `cs` (its system) and `cg` (its segments), and its cut units are
its segments (`'own:'+system+':'+i`). Each route owns `fp` fiber pairs on every segment it crosses (`pairsMax`), the
routes' `fp` over a segment fit its cap (`sysAlloc`), and only pairs spare all the way (`sysSpare`) go to a new route or
more pairs for a route (`sysPairs`). A full route that lights its next pair (`sysLitQuote`), or a new branch, can also take
pairs other routes do not light (`sysTake`, `95-modals/84-sys-pairs.js`). A system of one segment, as every own cable before systems, still hangs on its
trench, and the trench ref hits every route of the system. The planner (`UI.sel.type` `plan`) and a route's system panel are in
`95-modals/83-sys-planner.js`, the panel of a whole system (`UI.sel.type` `sys`) in `95-modals/85-sys-panel.js` with its line and
the stretch picked on it (`sysLine`, `sysPicked`) in `95-modals/84-sys-line.js`; the map draws the plan (`96-map/53-planned-system.js`), takes taps on cities for it
(`96-map/85-plan-picks.js`), and strokes each segment of a system once (`96-map/54-own-systems.js`).

## The life of a day

`frame()` (requestAnimationFrame) accumulates time (`runClock()`); every `DAY_MS × speed` it starts a day, inside a
try/catch so one bad tick never freezes the game. In play the day runs with the route worker (below), one day in flight
at a time: the clock waits for the day, never the other way round, so a machine that cannot keep up at ×8 plays slower
instead of freezing to catch up. Without a worker it calls `dayTick()`, at most four times per frame.

A day is a generator, `dayRun()` (`src/game/88-days/10-day-tick.js`): `dayPreRun()` (the world moves on), then
`dayPost()`, and the intern's shift (`opsRun()`) and the sales desk's (`slAutoRun()`) inside it are generators too. Each
`yield` is a `compute()` the day needs before it goes on: the day's own routing, then a recompute after failures and
events, and after the intern's jobs. `dayTick()` (tests, the fallback) answers each one with `compute()` on the spot
(`dayGo()`); in play the route worker answers them. `yield DAY_REST` is not a routing, only a place where a long day may
let a frame through. Same steps, same random numbers either way: routing draws none. Nothing of a day routes on the page:
a failure (`failureRun()`; `fireFailure()` plays one at once through `runNow()`), a DDoS and Auto-RTBH (`ddosNewsRun()`),
the chaos monkey's snip (`mkSnipRun()`), an event's cut (`eventRun()`: its routing is deferred to the next yield) and the
sales desk's trials (a `{trial}` yield the worker answers with yes or no, `offerTrial()`) are all steps. The intern's
orders are generators too, with a rest after each job.
A big autosave is packed, turned into text and compressed in the worker (`rwSave()`), the page only writes it. The
diverse-paths map and the latency floors new offers need are worked out a millisecond a frame ahead (`diversityWarm()`,
`latWarm()`). A rest waits for the next frame only when none was drawn just now (`rwLater()`).

Land routes (#527): two cities on one landmass are joined over land (`overland()`, `isSub()`) only where land really
joins them (a path at most 1.5 times, or 300 km more than, the straight line) and, across borders outside Europe and
North America, both countries lie on one real terrestrial corridor (`LAND_CORR`: Transit Europe-Asia, Cape to Cairo,
EPEG…); elsewhere a route is built hop by hop or by sea. A land route's length is `landKm()`, the shortest path over
land on a grid of the coastline, not the straight line. Straits and lakes the coastline gets wrong are set by hand (`LG_JOIN`, `LG_CUT`, `LG_WATER` in the grid script). The grid never runs in the page: `scripts/land-routes.js` (model in `scripts/lib/land-grid.js`) writes
the answers into `src/game/20-world/68-land-routes.js`, which `70-rules/12-land-routes.js` reads (also `stitched()`,
the multi-carrier price floor). Run the script after adding or moving a city or changing a corridor; gameplay rule W10 checks the table is
current. Links keep the `km` they were built with.

The daily mood check asks "a path without subsea" for each customer that wants one: during that loop the land-connected
islands are worked out once (`TERR`, `terrIslands()`), and two cities have a land path when they share one.

The day:

1. Advances `S.day`, runs scheduled world events (conferences, IX price wars, licences).
2. Runs `compute()` to route today's traffic.
3. Records history for 95th-percentile billing, stats and streaks.
4. Rolls failures (`failureRun()`) and events (`fireEvent()`) when their timers run out,
   and expires incidents.
   Then the NOC intern's standing orders (`opsRun()`, or `opsDay()` in one go), if one is hired: each order clicks the
   same `ACT` actions a player would, muted, within its monthly budget, and the shift routes again (a yield) before
   decommissioning, which reads today's loads, and at the end, each only if a job changed the network. An order that
   throws is paused; the day goes on. The NOC gets one notice a week. The orders plan for every POP each day, so what
   they count is counted for all POPs in one pass (`portsAt()`, `cachePlan()`, `pniFlows()`, `pniBatch()`), never one
   pass over the network per POP.
   Then the sales desk (`slAutoDay()`), if someone runs sales and the player lets them sign: deals are Sales', never
   the intern's. Each salesperson signs in their own style (a routing trial a day, or the shark's sign-everything).
5. Updates customer mood, churn and new offers; IX members join; loans tick.
6. Every 30 days: bills the month (revenue minus costs) and checks for bankruptcy.
7. Checks goals, level and badges.

## compute(): the traffic model

1. Builds a graph from your live links: parallel links between the same two cities
   merge into one edge with summed capacity. The routing metric belongs to the city pair
   (`S.pairMet`), unless a link has its own (`l.met`, #437), and sets the edge's weight; Dijkstra gives
   shortest paths from each POP. With different metrics on one edge, the lowest fills first and sets the
   edge's weight and latency; the others take the overflow (`fillRanks()`, `pairLead()`).
   Links on standby (`l.standby`) add their capacity to the edge, but when loads are
   handed back to links the active ones fill first and standby links take the rest. One exception:
   a circuit with a latency limit that is late or short may ride standby links (`l2Standby()` in
   `31-parallel-links.js`). It runs after every circuit has its place, the tightest limit first, and uses only
   room no other circuit holds, so no other circuit is worse off. IP traffic is routed after all circuits, so on the
   path it moves to there can be less room left for that. The circuit moves only if one path then carries all of
   it in time: any path on Lowest latency, only other links on its own path with metrics or a pin. Offers
   (`latOf()`) and the Move window (`hopLat()`) count on it too.
   An edge's latency is its fastest link's, but a circuit's is not (#539): once the L2 pass
   has decided how much each circuit carries, `l2Place()` (`31-parallel-links.js`) puts it on
   the edge's links fastest first, latency contracts first and the tightest budget first, and
   `R.l2lat` is the slowest link each one needed. The circuits stay on those links in `R.load`,
   and `R.l2put` keeps what they hold on each, so a wave they fill while the route has room is
   not reported as congested (`cktFull()`).
2. Builds the exit list `E`: embedded caches (rank 0), PNIs and IX ports (2, both peering),
   transit (3). Each exit has a capacity, the networks it can reach (`ok(net)`) and an
   egress preference (`high`, `normal`, `low` = backup only). A transit port can also be set to
   carry (`t.carry`): see step 4.
3. Builds flows: for every POP, its demand (eyeballs and customers) split across
   destination networks by their traffic share (`NSH`, with regional variants for
   China, Russia and Korea), localised per city: the networks that sell to homes split their part by where their users
   live (`locSh()`, `30-networks/45-home-markets.js`, #48). Incidents can add junk flows or scale demand.
4. Routes flows rank by rank: the nearest usable exit first, ECMP across equal exits (a PNI goes before an
   IX port at the same distance: `PNI_TIE`, #298),
   consuming link, router (`nodeCap`) and exit capacity. A carrier's own transit port also
   goes first, before plain transit, for traffic bound for that carrier or for a network that buys
   transit from it (`25-direct-egress.js`: the shorter AS path): always at its own POP, and from every
   POP when the port is set to carry. Such a port is still an ordinary transit exit for the other
   POPs. Backup, RouteScript and Auto-TE rules keep their say, and so does a Prefer-marked port at its own POP (the other
   POPs keep the rule). With Auto-TE, overflow spills
   onto alternate paths (spill tiers, `spill at 80% within 10 ms`, first try the fastest detour under the line within
   that budget: `tiers()` in `29-route-core.js`); RouteScript rules (`teRules()`) can prefer, avoid, cap, drain
   or blackhole.
5. Layer-2 customers (L2VPN, SD-WAN, waves) are carved out of link capacity first.
   The optional **Auto-TE for L2 circuits** switch (`S.te.l2`, off for new and existing saves)
   lets unpinned circuits spill across residual paths before IP traffic is routed. It needs the
   main Auto-TE controller and a supported backbone. `29-l2-te.js` applies spill thresholds,
   latency tiers, router capacity, and circuit latency budgets; ordinary detours use the core's
   metric reach, while latency tiers use their explicit extra-latency budget, as IP TE does.
   Live pins keep their existing allocation. Actual circuit paths and
   shares are reported in `R.l2route`, their split count in `R.l2split`, and moved bandwidth in
   `R.teMoved` along with IP detours. TE route records are marked so scenic routing does not
   reuse partial TE allocations when the option is turned off.
6. Totals costs (`R.cost`) and revenue (`R.rev`) per month.

It runs every day and after every action, so it is built for big networks: the graph works on city
indices (`CIDX`), each exit is asked once per network what it can reach, and `R.ef` (what crosses each
link) is only put together for a link when something reads it.

What follows from the network's shape alone is kept from one call to the next (`29-route-cache.js`): the shortest
paths from every POP, and who reaches whom with each network's exit lists. Each has a key made of everything it is
built from (the live graph with its weights; every exit with what it reaches and how it is preferred, RouteScript and
the events that move routes), so most days, when only demand changes, they are reused, and any other change rebuilds
them. Only indices are kept: exits, lists and paths are made fresh every call, because routing writes on them.
`tests/route-cache.slow.test.js` checks the keys, and the equivalence tests route with and without the kept tables.
`scripts/route-fuzz.js` plays hundreds of random seeded games on main's page and this checkout's at once, comparing all
of R and S after every move and day, with the kept tables and without (`tests/route-fuzz.slow.test.js` plays a few).

Each loop of `compute()` runs in a function of its own (the money is `computeMoney()`). V8 optimises a small function
quickly and keeps it; `compute()` as one 33 KB function never stayed optimised: it ran in baseline code, boxing every
number, and was compiled again and again in the background only to be thrown away, which cost more CPU than the routing
itself. Keep it that way: a new loop goes in a function.

The routing core, the loops that place every flow on an exit (`rankPass`, `directPass`, `sendGroup`, `send`, `push`,
`carry`, `altPath`), lives in `ROUTE` (`29-route-core.js`), made once at load: `compute()` hands it the day's state
(`ROUTE.nodes()`, `ROUTE.run()`). Made inside `compute()`, as they were, they were new functions every call, and V8 threw
away the code it had compiled for the old ones. The core reads exits by number from typed columns (`USED`, `CAPX`, `CIX`,
`HPX`, `VISX`), and each list as an object of one shape (`lx()`). For each list and source city, the route cache also
keeps the list in the order routing tries it (`xOrder()`: by preference, then distance, a stable sort): on a day the cache
is used, a flow's first group is where that order starts, past the exits that filled up, instead of a scan of the whole
list, and what is left needs no sort. Auto-TE marks the pairs that have no detour (`TEF`), the answer to most of its
asks. `tests/day-steps.slow.test.js` and the routing equivalence tests hold all this to the same results.

Served share per city (`sfOf`) drives eyeball revenue and customer mood.

## Routing in a worker

During play, each day's `compute()` runs off the main thread (`src/game/80-simulation/28-route-worker.js`), so a big
network does not freeze the page once a day.

- **Built from the page itself.** The worker is the page's own inline game script (`document.currentScript.textContent`)
  run again from a Blob URL, after a short prelude of inert stand-ins for `document`, storage and the other DOM globals,
  and the dictionary. Nothing is fetched, and a release cannot mismatch.
  In the worker `RW_IN` is true and `boot()` never runs; the catalogs are rebuilt by the same top-level code.
- **The day in steps.** In play, `frame()` calls `rwDay()`, which runs `dayRun()` (see "The life of a day") with
  `rwGo()`: the steps run on the page up to a yield, then S and what routing reads of yesterday's R (`R.load`,
  `R.l2route`, `R.efg`) are posted, and the day goes on in `rwDone()` when R comes back. The next day waits until the
  last step has run. So a day sees exactly the routing it would have had in one go: same results, same random numbers.
  At a `DAY_REST`, a day that has run `RW.budget` ms (half a frame: 3 to 8, or up to 32 on a device slower than 50 frames a second) already goes on after the next frame
  (`RW.later`, `rwLater()`), so a phone gets its frames between the steps of a big network's day. Half a day is never
  saved; nothing else starts meanwhile. `tests/day-steps.slow.test.js` plays a second page as the worker and compares every
  day with `dayTick()`.
- **What crosses.** `R.ef` and `R.fl` are lazy getters; their pieces (`R.efp`, `R.flc`) travel instead, typed arrays
  transferred, and `efBuild()`/`flDefine()` (in `30-compute.js`) rebuild the same lazy R on the page. What crossed each
  link (`R.efp.L`) crosses as typed arrays with each exit key once (`rwLOut()`), and the page decodes a link only when
  something reads it (`rwLIn()`). Two parts are not sent again when they would be the same: `R.egDesc` comes back as 0
  when it is the last one key for key (the page keeps `RW.desc`), and `R.efg` is not posted back while R is the worker's
  own last answer (`RW.wR`; the worker keeps it in `RW.last`). Both sides read every message in order, so they always
  hold the same last one; `tests/day-steps.slow.test.js` plays a second page as the worker and checks it all.
- **Actions mid-day.** Every `compute()` bumps `RW.gen`. If an action routed while a day was in flight, the worker's
  answer is stale: it is dropped and the day ends with the action's R.
- **Fallbacks.** Tests (`__TUBES_TEST__`, and jsdom has no Worker), `window.__TUBES_SYNC__`, a browser without workers, a
  post that fails or a worker that errors take the synchronous path (`rwKill()` routes the day in flight on the page).
- **Still on the main thread**, because the caller reads R right away: actions (`after()`), loading a game, failures and
  RouteScript what-ifs and the link panel's cut check. Everything a day routes (failures, events, DDoS, the chaos monkey,
  the intern's shift, the sales desk's trials, the paper tests of customer level 14) is a yield of the day, so it goes to the worker.
## Actions and rendering

- Player actions live in `ACT`. Buttons render as `btn(label, act, args, cls, disabled)`
  and a delegated click handler calls `ACT[act](JSON args)`.
- An action validates its inputs (they come from the DOM), mutates `S`, says what
  happened on the button that was clicked (`answer()`) and calls `after()`.
- `after()` = `purgeInc()` + `compute()` + `checkGoals()` + `renderAll()` + `save()`.

## Messages, the desk and the admin panel

Nothing opens over the map by itself. Each message goes to one place (`95-modals/10-messages.js`): `answer()` on the
button that was clicked, `mark()` a dot at a place on the map (its panel says what), `diary()` counted by month,
`paper()` The Daily Packet, `banner()` the one line for a huge crisis. What needs a decision is not sent at all: the
desk works it out from the game each time it is drawn (`deskItems()`, `95-modals/30-desk.js`).

The admin panel's tools are in `90-actions/93-admin.js`. Each runs through `admDo()`, which keeps a copy of the game to
undo it; switches are `S.admin`, and a rule asks `adm('name')`. The tools that need a choice are in
`90-actions/94-admin-tools.js`.

## Panels

- `renderLeft()` draws the left tabs (deals, NOC, customers…), `renderPanel()` the
  selection panel (city, link, network). On phones these become bottom sheets
  controlled by `renderTabbar()`.
- These panels and the dashboard are rebuilt as HTML every tick and written with `morph()`, which
  patches only what changed. Buttons whose action changed are replaced, so taps stay safe (#44).
- The map is a canvas drawn by `draw()` from `frame()`. Zoomed out (`lodFar()`) it uses
  a simplified style; parallel waves are grouped by `linkGroups()`. `mapStill()` decides whether a frame is drawn:
  when nothing changed (paused, animations off) it is not, except once a second; when only the animation clock moved
  (packets, waves, clouds, floaters) the map is ambient and drawn at most 30 times a second; anything else that moves
  (camera, pointer, selection, the network) gets every frame (`tests/frame-pacing.slow.test.js`).

## Saves and imports

- `save()` writes `S` to localStorage every few seconds and after actions, into this window's slot
  (`UI.slot`, `src/game/91-slots.js`): `ww-save-v1:<id>`, plain JSON or `gz:`-compressed above a million
  characters, with a stamp `sv:{seq,at}` appended. Then the index `ww-slots` (name, ASN, preset, day, tier,
  cash, last played, size, seq) is updated; the title screen lists networks from the index alone. A save whose text is
  the one the slot already holds (a paused game, nothing changed) is not written again, unless the page is closing.
- Each tab keeps its slot in `sessionStorage['ww-slot']`. One window per slot: a Web Lock
  (`ww-slot:<id>`) where supported, plus a heartbeat `ww-open:<id>`; BroadcastChannel `ww-slots` asks
  another window to hand over, and the `storage` event stops a window whose slot was saved newer elsewhere
  (higher seq) or deleted. A window never writes a slot whose index seq is newer than its own.
- An exported file or transfer link is `{app:'world-wide-wires', format:1, version, exported, S}`
  (`src/game/91-save.js`). Every save of format 1 loads in every later version (`tests/saves.test.js`).
  Files of Series of Tubes are refused with one sentence, and its `sot-*` storage is never read or deleted.
- `boot()` loads the save through `migrate()` → `sanitize()`. If loading throws, the
  slot is kept and marked damaged in the index (it can still be exported or deleted).
- `sanitize(s)` is the gate for all untrusted state (saves and imported files): it
  drops unknown ids, clamps numbers, repairs references and fills defaults. Every new
  field in `S` needs a line there.

## Text

Text is keyed by label ([ADR 0003](adr/0003-translations-by-label.md)):

- `tr('area.label', vars)` looks up `DICT['area.label']` and fills `{placeholders}`; `trn('area.label', n)`
  picks `one` or `other` of a plural; `N_('area.label')` marks a label kept in a table or a save.
- `DICT` is the English (`src/i18n/en.js`, inlined into the page). There is no other language.
- Static markup uses `data-i18n="label"`, `data-i18n-aria-label`, `data-i18n-title`.
- The build swaps labels for short ids in the shipped page (`scripts/lib/compile-labels.js`);
  `N_()` labels stay whole because saves keep them.
- `npm run i18n:check` checks the dictionary against the code.

## Tests

`tests/*.test.js` use `node:test` and `tests/harness.js`, which assembles `src/` in memory, so tests
never run a stale build. `npm test` runs every file in `tests/`; a new suite needs no registration:

```js
const { load } = require('./harness');
const { ev, errors } = load();            // seeded, deterministic
ev("ACT.start({});S.cash=1e8;ACT.launchBB({city:'fra'})");
ev("compute()");
assert.equal(ev("R.reach>0"), true);
assert.deepEqual(errors, []);
```

`ev()` runs code inside the page. To force a specific random failure, patch the
picker, e.g. evaluate `failureRun` with a `.replace(…)` and play it with `runNow(…)` (it is a generator).
Use `window.__reseed(n)` to reset the random sequence mid-test.
