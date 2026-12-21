/**
 * Writes a contact sheet PNG for a seed: terrain | elevation | rainfall
 *                                        regions | player A features | player B features (zoomed)
 *
 *   npm run preview -w @idler/worldgen -- [seed] [size] [outDir]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BIOMES, generatePlayerLayer, generateWorld, renderLayer, worldHash } from "../src/index.ts";
import { encodePng, sheet } from "./png.ts";

const [seedArg = "hearthwild", sizeArg = "128", outDir = "out"] = process.argv.slice(2);
const size = Number(sizeArg);
const t0 = performance.now();
const world = generateWorld(seedArg, { width: size, height: size });
const t1 = performance.now();
const a = generatePlayerLayer(world, "player-a");
const b = generatePlayerLayer(world, "player-b");
const t2 = performance.now();

// Per-player feature layers are tile-level detail, so show a zoomed window around the coastal region
// a new player would most likely start in (region 0 is the first labelled coastal basin).
const start = world.regions[0];
const win = Math.max(16, Math.round(size / 4));
const ox = Math.min(size - win, Math.max(0, Math.round((start?.cx ?? size / 2) - win / 2)));
const oy = Math.min(size - win, Math.max(0, Math.round((start?.cy ?? size / 2) - win / 2)));
const crop = (rgba: Uint8ClampedArray) => {
  const out = new Uint8ClampedArray(size * size * 4);
  const k = size / win;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const s = ((oy + Math.floor(y / k)) * size + ox + Math.floor(x / k)) * 4;
      out.set(rgba.subarray(s, s + 4), (y * size + x) * 4);
    }
  return out;
};
const layers = [
  renderLayer(world, "terrain"),
  renderLayer(world, "elevation"),
  renderLayer(world, "rainfall"),
  renderLayer(world, "regions"),
  crop(renderLayer(world, "features", a)),
  crop(renderLayer(world, "features", b)),
];
const scale = Math.max(1, Math.round(384 / size));
const img = sheet(layers, size, size, 3, scale);
mkdirSync(outDir, { recursive: true });
const file = join(outDir, `world-${seedArg}-${size}.png`);
writeFileSync(file, encodePng(img.rgba, img.width, img.height));

const land = world.regionId.reduce((s, r) => s + (r >= 0 ? 1 : 0), 0);
const rivers = world.river.reduce((s, r) => s + (r ? 1 : 0), 0);
const counts = new Map<string, number>();
world.biome.forEach((b) => counts.set(BIOMES[b]!.name, (counts.get(BIOMES[b]!.name) ?? 0) + 1));
console.log(`seed=${seedArg} size=${size} hash=${worldHash(world)}`);
console.log(`world ${(t1 - t0).toFixed(1)}ms, 2 player layers ${(t2 - t1).toFixed(1)}ms`);
console.log(`land ${land} cells, river cells ${rivers}, lakes ${world.lakes.length}, regions ${world.regions.length}`);
console.log(
  "regions:",
  world.regions.map((r) => `${r.id}:${BIOMES[r.dominantBiome]!.key}/${r.area}/d${r.depth}`).join(" "),
);
console.log("biomes:", [...counts].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(", "));
console.log(`wrote ${file}`);
