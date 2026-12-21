import test from "node:test";
import assert from "node:assert/strict";
import { Biome, FEATURES, areaScale, NO_FEATURE, generatePlayerLayer, generateWorld, worldHash, type World } from "../src/index.ts";

const SIZE = { width: 96, height: 96 };
const cache = new Map<string, World>();
const world = (seed: string | number, extra: object = {}) => {
  const key = JSON.stringify([seed, extra]);
  if (!cache.has(key)) cache.set(key, generateWorld(seed, { ...SIZE, ...extra }));
  return cache.get(key)!;
};

test("same seed and params give an identical world", () => {
  const a = generateWorld("determinism", SIZE);
  const b = generateWorld("determinism", SIZE);
  assert.equal(worldHash(a), worldHash(b));
  assert.deepEqual(a.regions, b.regions);
  assert.deepEqual(a.lakes, b.lakes);
});

test("different seeds give different worlds", () => {
  assert.notEqual(worldHash(world("alpha")), worldHash(world("beta")));
});

test("string and numeric seeds are both accepted", () => {
  assert.equal(worldHash(world(12345)), worldHash(world(12345)));
});

test("ocean fraction follows the parameter", () => {
  const w = world("ocean", { oceanFraction: 0.4 });
  const ocean = w.ocean.reduce((s, v) => s + v, 0) / w.ocean.length;
  // Below-sea cells enclosed by land become lakes, so ocean can come in slightly under.
  assert.ok(ocean > 0.3 && ocean <= 0.41, `ocean fraction ${ocean}`);
});

for (const seed of ["hydro-1", "hydro-2", "hydro-3"]) {
  test(`every land cell drains to the sea without cycles (${seed})`, () => {
    const w = world(seed);
    const n = w.params.width * w.params.height;
    for (let i = 0; i < n; i++) {
      if (w.ocean[i]) continue;
      let c = i;
      let steps = 0;
      while (w.receiver[c]! >= 0 && !w.ocean[w.receiver[c]!]) {
        c = w.receiver[c]!;
        assert.ok(++steps < n, `cycle from cell ${i}`);
      }
      assert.ok(w.receiver[c]! >= 0 || isEdge(w, c), `cell ${i} dead-ends at ${c}`);
    }
  });

  test(`rivers are continuous and flux grows downstream (${seed})`, () => {
    const w = world(seed);
    let rivers = 0;
    w.river.forEach((size, i) => {
      if (!size) return;
      rivers++;
      const r = w.receiver[i]!;
      if (r < 0 || w.ocean[r]) return;
      assert.ok(w.flux[r]! >= w.flux[i]!, `flux drops below cell ${i}`);
      // A river's next cell is a river of at least the same size, or a lake it feeds.
      assert.ok(w.river[r]! >= size || w.lakeId[r]! >= 0, `river breaks at ${i} -> ${r}`);
    });
    assert.ok(rivers > 20, `only ${rivers} river cells`);
  });

  test(`lakes are not rivers and spill through an outlet (${seed})`, () => {
    const w = world(seed);
    for (const lake of w.lakes) {
      assert.equal(w.lakeId[lake.outlet], lake.id);
      assert.ok(lake.area >= w.params.lakeMinArea * areaScale(w.params));
    }
    w.lakeId.forEach((id, i) => {
      if (id >= 0) assert.equal(w.river[i], 0);
    });
  });

  test(`regions cover all land and drain into lower-id regions (${seed})`, () => {
    const w = world(seed);
    let area = 0;
    w.regionId.forEach((r, i) => {
      assert.equal(r >= 0, !w.ocean[i], `cell ${i}`);
    });
    for (const r of w.regions) {
      area += r.area;
      assert.ok(r.downstream < r.id, `region ${r.id} drains up to ${r.downstream}`);
      assert.equal(r.depth, r.downstream < 0 ? 0 : w.regions[r.downstream]!.depth + 1);
    }
    assert.equal(area, w.regionId.reduce((s, r) => s + (r >= 0 ? 1 : 0), 0));
  });
}

const isEdge = (w: World, i: number) => {
  const x = i % w.params.width;
  const y = Math.floor(i / w.params.width);
  return x === 0 || y === 0 || x === w.params.width - 1 || y === w.params.height - 1;
};

test("a map with no ocean still drains off the edges", () => {
  const w = generateWorld("landlocked", { ...SIZE, shape: "open", oceanFraction: 0 });
  assert.equal(w.ocean.reduce((s, v) => s + v, 0), 0);
  assert.ok(w.river.some((r) => r > 0));
});

test("water biomes match the water layers", () => {
  const w = world("biomes");
  w.biome.forEach((b, i) => {
    if (w.lakeId[i]! >= 0) assert.equal(b, Biome.Lake);
    if (w.ocean[i]) assert.ok(b === Biome.Ocean || b === Biome.DeepOcean);
  });
});

test("player layers share the macro world but differ in detail", () => {
  const w = world("players");
  const a1 = generatePlayerLayer(w, "alice");
  const a2 = generatePlayerLayer(w, "alice");
  const b = generatePlayerLayer(w, "bob");
  assert.deepEqual(a1.feature, a2.feature);
  let diff = 0;
  a1.feature.forEach((f, i) => {
    if (f !== b.feature[i]) diff++;
    assert.equal(f === NO_FEATURE, w.ocean[i] === 1 || w.lakeId[i]! >= 0, `cell ${i}`);
  });
  assert.ok(diff > 100, `only ${diff} tiles differ`);
});

test("every region deals its full feature spread to every player", () => {
  const w = world("spread");
  const layer = generatePlayerLayer(w, "carol");
  // Each region of decent size should show several distinct feature kinds, not one clump.
  for (const r of w.regions.filter((r) => r.area >= 150)) {
    const kinds = new Set<string>();
    w.regionId.forEach((id, i) => {
      const f = layer.feature[i]!;
      if (id === r.id && f !== NO_FEATURE) kinds.add(FEATURES[f]!.kind);
    });
    assert.ok(kinds.size >= 3, `region ${r.id} only has ${[...kinds].join(",")}`);
  }
});

test("golden hash pins generator output for this GENERATOR_VERSION", () => {
  // If this fails on purpose, bump GENERATOR_VERSION in src/world.ts and update the hash.
  // Stored worlds keyed by (seed, version) depend on old seeds reproducing exactly.
  assert.equal(worldHash(generateWorld("hearthwild", { width: 128, height: 128 })), "fccae11d");
});
