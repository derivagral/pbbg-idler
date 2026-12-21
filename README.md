# PBBG Idler

A browser idle RPG in a TypeScript monorepo. One character can gather at local nodes, fight one opponent at a time, rest and travel between three prototype regions. The server runs the simulation even when the browser is closed. The optional Babylon viewer renders the latest state.

[Worldbuilding notebook](creatives/README.md) · [Playthrough](docs/DEMO.md) · [API and saves](docs/CONTRACTS.md) · [Current game content](packages/contracts/src/content.ts)

## Run locally

Use Node.js 24+ and npm. The server uses the built-in `node:sqlite` module.

```sh
npm ci
npm run build
npm start
```

Open [localhost on port 3001](http://localhost:3001). Create an account and name your character. No external services or seeded accounts are required. Keep `data/game.sqlite` to retain your accounts, sessions and progress between starts.

For development, `npm run dev` starts the API on 3001 and Vite on [port 5173](http://localhost:5173). If the default npm cache is read-only, use `npm ci --cache ./work/npm-cache`.

## Play the current prototype

Pick one gathering node, enemy or rest activity. Every two seconds the server advances that activity. One completed gather or one victory earns one renown **in the current region**. Travel to a different unlocked region starts you resting and retains inventory.

| Working name | Access | Gathering skills |
| --- | --- | --- |
| The Hearthwild | Starting region | Woodcutting, mining, fishing, foraging |
| The Drowned Fen | 300 Hearthwild renown | Mining, fishing, foraging |
| The Kilnworks | 600 Drowned Fen renown | Woodcutting, mining, foraging |

Each gathering node has its own three weighted finds. Every kill rolls once on that enemy's drop table. Inventory stacks are grouped by region. The game defines five rarity labels, with tiers 1–4 in use. The original five possible rewards per skill have been replaced by local loot tables.

The player has 30 HP and attacks first for 6 damage. A surviving opponent retaliates. After a win the next opponent of that type appears on the next combat tick. A defeat costs a recovery tick. Rest restores 3 HP per tick. Enemy levels are advisory. Some tougher opponents can defeat a fresh character every time in uninterrupted auto-combat.

## Where to work

- Start in [creatives/](creatives/README.md) for geography, society, authored history and art direction. Current names, lore and balance are working examples. The notebook explains how to bring in a summary from another conversation.
- Edit [content.ts](packages/contracts/src/content.ts) for the playable catalog and [index.ts](packages/contracts/src/index.ts) for the API types. Display names can change independently of saved IDs.
- [Fastify and SQLite](apps/server/src/app.ts) handle authentication and persistence. The [engine](apps/server/src/engine.ts) owns simulation, randomness and catch-up.
- The [React interface](apps/web/src/App.tsx) and [optional 3D viewer](apps/web/src/viewer/StateViewer.tsx) share the catalog. Region-specific artwork is a [proposed experiment](creatives/ART.md).

## Verification

```sh
npm run check
```

This runs `npm run typecheck`, `npm test`, `npm run build` and `npm run test:browser` in order. The integration suite covers server state, travel, local loot, save upgrades, sessions and offline progress. Playwright exercises the starting region, returning login, persistence, responsive layout and WebGL fallback.

Leave port 3001 available for Playwright. It launches the production build with a separate database under `work/`. It uses `CHROMIUM_PATH`, system Chromium at `/usr/bin/chromium`, or Playwright's browser. Run `npx playwright install chromium` if necessary. Reports go to `playwright-report/` with failure traces in `test-results/`.

## Runtime configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | API and production frontend port |
| `HOST` | `0.0.0.0` | Listen address |
| `DB_PATH` | `data/game.sqlite` | Absolute or repository-relative database path |
| `TRUST_PROXY` | Off | Set to `true` only behind a trusted proxy that controls forwarded headers |
| `COOKIE_SECURE` | Off | Set to `true` to require HTTPS session cookies |

Run a single Node process with persistent local SQLite storage. Catch-up after a gap is limited to the latest 24 hours per reconciliation. While the server is running, closed browsers continue to accrue progress through background ticks.
