# @idler/worldgen

Pure, deterministic world generation: `(seed, params) => World`. No game state, no I/O,
no dependencies. Same seed and params give a bit-identical world in Node and in the
browser, so the server can store a seed instead of a map and the client can regenerate it.

```ts
import { generateWorld, generatePlayerLayer } from "@idler/worldgen";

const world = generateWorld("hearthwild", { width: 128, height: 128 });
const mine = generatePlayerLayer(world, playerId); // per-player tile features
```

## Pipeline

Water first, biomes on top. Rivers are a consequence of the terrain, never a tile roll.

| Stage | File | What it does |
| --- | --- | --- |
| Height | `height.ts` | Warped fBm + ridged mountain belts + edge/island falloff. Sea level by quantile, so `oceanFraction` holds for every seed. Below-sea basins not connected to the edge are left for hydrology to turn into lakes. |
| Climate | `climate.ts` | Temperature from latitude and altitude. Rain from a moisture sweep along the prevailing wind: wet windward slopes, rain shadows in the lee. |
| Hydrology | `hydrology.ts` | Priority-flood depression filling, D8 steepest descent, rainfall-weighted flow accumulation. Rivers = flux over a threshold (3 sizes). Lakes = kept depressions, each with an outlet. Every land cell provably drains to the sea. |
| Biomes | `biomes.ts` | Moisture = rain + nearness to fresh water. Whittaker lookup plus overrides for peaks, beaches, marsh. |
| Regions | `regions.ts` | Watersheds. The drainage tree is cut into sub-catchments of about `regionTargetArea`, small fragments merged. Borders follow ridgelines, rivers run through regions, and each region knows which region it drains into and how many hops it is from the sea (`depth`). Ids are ordered by depth. |
| Player detail | `detail.ts` | Per-player feature layer (grove, ruin, ore seam, ford...). Dealt from a shuffle bag per (region, terrain) so every region shows its full spread for every player. |

Width/height are resolution, not world size: a 256 map is the 128 map in finer detail.
Area-like params are written for 128x128 and scaled (`areaScale`).

## Determinism rules

- Only integer hashing and `+ - * / floor sqrt min max` in the pipeline. No `Math.pow`,
  `exp`, `sin` etc., which engines are allowed to round differently.
- Each stage takes its own sub-seed (`derive(seed, "stage")`), so changing one stage's
  noise doesn't reshuffle the others.
- A golden-hash test pins the output. If you change output on purpose, bump
  `GENERATOR_VERSION` and update the hash.

## Previews

```sh
npm run worldgen:preview -- [seed] [size] [outDir]   # PNG contact sheet (default out/)
npm run worldgen:web                                  # map explorer on :5180
```

The PNG sheet shows terrain, elevation, rainfall, regions, and two players' feature
layers zoomed on the starting coastal region. The explorer lets you change seed and
params live and hover tiles for biome, flux, region and feature.

`renderLayer(world, layer)` returns RGBA bytes for `new ImageData(...)`, so the same
renderer works for a game minimap.

## Timings (128x128, Node 22, this container)

World ~60-80 ms, player layer ~5 ms. 256x256 world ~200 ms.
