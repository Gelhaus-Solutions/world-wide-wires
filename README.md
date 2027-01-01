# World Wide Wires

**Build the internet.** A cartoon browser game about how the internet works.

![The start of a game](docs/images/start.jpg)

You start with one router in one city and grow into a transit-free Tier 1:

- **Customers:** home broadband, enterprises, hosting, L2VPNs, DDoS protection, high-frequency traders with latency
  budgets, AI GPU data centers and hyperscaler DCI deals. Some come with very specific requirements.
- **Interconnection:** IP transit billed on the 95th percentile, internet exchanges with route servers,
  open/selective/restrictive/paid peering, PNIs, embedded CDN caches, and NNI fabrics for virtual circuits and remote
  peering.
- **Infrastructure:** leased waves on subsea cable systems modelled on real ones, dark fiber (leased or self-built)
  lit with DWDM and ZR+ optics, router generations that cap your port speeds, and LAGs to bundle ports.
- **Traffic engineering:** see exactly what fills each link, tune link metrics and egress preferences, and route
  traders over the fastest path and backups the scenic way.
- **Things break, constantly:** backhoes, sharks, fat fingers, route leaks, RPKI mishaps, DDoS, cooling failures,
  cable cuts, sanctions and sovereign internet drills.

Every company is a pun. No real company names are used.

No accounts, no cookies, one player. The game talks to no server but the one its page came from, and your network is
saved in your browser.

## Play

```sh
npm ci
npm run build     # writes the game to _site/
npm run serve     # builds and serves it on localhost
```

The build is one static page. `_site/index.html` also opens with a double click, without a server; fonts and icons do
not load that way.

## Development

```sh
npm run dev       # development server on localhost: assembles src/ on every request, reloads on save
npm test          # headless tests
npm run i18n:check
npm run perf -- --base-ref origin/main   # big-network benchmark against main (--browser: also in Chromium)
npm run mcp       # the game as an MCP server, so an AI client can play and debug it (docs/MCP.md)
```

[ARCHITECTURE.md](docs/ARCHITECTURE.md) explains where the code lives and how a day of simulation runs.
[CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) apply to everyone taking part.

## Where it comes from

World Wide Wires is a fork of **[Series of Tubes](https://github.com/fjaeckel/seriesoftubes)** by Frederic Jung, taken
at version 5.22.0. The game, its drawings and its look are his work and that of its contributors; this fork goes its
own way from there. Saves of Series of Tubes do not load here.

## License

[MIT](LICENSE)
