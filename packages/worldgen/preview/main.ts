import { BIOMES, FEATURES, NO_FEATURE, generatePlayerLayer, generateWorld, renderLayer, worldHash, type Layer, type PlayerLayer, type World } from "../src/index.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("map");
const ctx = canvas.getContext("2d")!;
const inputs = ["seed", "size", "shape", "layer", "player", "ocean", "mountains", "wind", "river"].map((id) => $<HTMLInputElement>(id));
let world: World;
let player: PlayerLayer;

const build = () => {
  const [seed, size, shape, , , ocean, mountains, wind, river] = inputs.map((i) => i.value);
  const n = Number(size);
  const t0 = performance.now();
  world = generateWorld(seed!, {
    width: n,
    height: n,
    shape: shape as World["params"]["shape"],
    oceanFraction: Number(ocean),
    mountains: Number(mountains),
    wind: wind as World["params"]["wind"],
    riverThreshold: Number(river),
  });
  const t1 = performance.now();
  player = generatePlayerLayer(world, inputs[4]!.value);
  const t2 = performance.now();
  draw();
  $("stats").textContent =
    `hash ${worldHash(world)}\n` +
    `world ${(t1 - t0).toFixed(0)} ms, player layer ${(t2 - t1).toFixed(1)} ms\n` +
    `regions ${world.regions.length}, lakes ${world.lakes.length}\n` +
    `river cells ${world.river.reduce((s, r) => s + (r ? 1 : 0), 0)}`;
};

const draw = () => {
  const { width: w, height: h } = world.params;
  canvas.width = w;
  canvas.height = h;
  const rgba = renderLayer(world, inputs[3]!.value as Layer, player);
  ctx.putImageData(new ImageData(rgba as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
};

canvas.addEventListener("mousemove", (e) => {
  if (!world) return;
  const { width: w, height: h } = world.params;
  const r = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - r.left) / r.width) * w);
  const y = Math.floor(((e.clientY - r.top) / r.height) * h);
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const i = y * w + x;
  const reg = world.regions[world.regionId[i]!];
  const f = player.feature[i]!;
  $("tile").textContent = [
    `(${x}, ${y}) ${BIOMES[world.biome[i]!]!.name}`,
    `elev ${world.elevation[i]!.toFixed(3)}  temp ${world.temperature[i]!.toFixed(2)}  moist ${world.moisture[i]!.toFixed(2)}`,
    `flux ${world.flux[i]!.toFixed(1)}  river ${world.river[i]}  lake ${world.lakeId[i]}`,
    `feature ${f === NO_FEATURE ? "-" : FEATURES[f]!.name}`,
    reg
      ? `region ${reg.id}: ${BIOMES[reg.dominantBiome]!.name}, ${reg.area} cells\n  drains to ${reg.downstream < 0 ? "sea" : `region ${reg.downstream}`}, ${reg.depth} hops from sea\n  neighbours ${reg.neighbours.join(", ")}`
      : "ocean",
  ].join("\n");
});

inputs.forEach((el, k) => el.addEventListener("change", () => (k === 3 ? draw() : k === 4 ? ((player = generatePlayerLayer(world, el.value)), draw()) : build())));
$("reroll").addEventListener("click", () => {
  inputs[0]!.value = Math.random().toString(36).slice(2, 8);
  build();
});
build();
