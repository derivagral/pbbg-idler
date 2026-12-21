/**
 * World content: regions, gathering nodes, enemies and items.
 *
 * Everything here is data. The engine reads it; it never hardcodes names or
 * numbers. A region is the unit of "where you farm": it owns its nodes and
 * enemies, and those own loot tables, so farming a place yields that place's
 * materials. Later systems (tiles, idle workers, guilds) should hang off
 * `NodeDef.id` and `RegionDef.id` rather than skills.
 *
 * GUESS markers: names, lore, level bands, weights, HP/attack and unlock
 * thresholds below are a first draft for feel, not tuned balance. Level bands
 * are advisory only until character growth exists; enemies above a fresh
 * character's band are expected to win.
 */
import type { Skill, Tier } from "./index.ts";

export type RegionId = "hearthwild" | "drowned-fen" | "kilnworks";

export interface LootEntry {
  itemId: string;
  /** Relative weight within its table. */
  weight: number;
  quantity: number;
}
export interface ItemDef {
  id: string;
  name: string;
  regionId: RegionId;
  source: Skill | "combat";
  /** Rarity, shared with the TIERS label/colour scale. */
  tier: Tier;
  /** Set on items whose job is to imply lore about another place. */
  flavor?: string;
}
export interface NodeDef {
  id: string;
  regionId: RegionId;
  skill: Skill;
  name: string;
  description: string;
  loot: LootEntry[];
}
export interface EnemyDef {
  id: string;
  regionId: RegionId;
  name: string;
  description: string;
  level: number;
  maxHp: number;
  attack: number;
  /** One roll per kill. */
  drops: LootEntry[];
}
export interface RegionDef {
  id: RegionId;
  name: string;
  levelBand: readonly [number, number];
  description: string;
  /** Shown once on arrival; implies history without stating it. */
  arrival: string;
  /** Where a defeated character wakes up. */
  recovery: string;
  /** Renown earned in another region that opens this one. Null = start region. */
  unlock: { regionId: RegionId; renown: number } | null;
  nodes: string[];
  enemies: string[];
}

/** Game-level names. The start region happens to share the game's name. */
export const GAME = {
  name: "Hearthwild",
  tagline: "A persistent little world",
} as const;

/** Player baseline until growth/equipment exist. Values match the slice. */
export const PLAYER_BASE = { maxHp: 30, attack: 6, restHeal: 3 } as const;
/** Renown per gather action or kill in a region. GUESS. */
export const RENOWN_PER_ACTION = 1;
export const START_REGION: RegionId = "hearthwild";

const item = (
  id: string,
  name: string,
  regionId: RegionId,
  source: ItemDef["source"],
  tier: Tier,
  flavor?: string,
): ItemDef => ({ id, name, regionId, source, tier, ...(flavor && { flavor }) });

export const ITEM_LIST: readonly ItemDef[] = [
  // The Hearthwild
  item("hearthwood-log", "Hearthwood log", "hearthwild", "woodcutting", 1),
  item("amber-resin", "Amber resin", "hearthwild", "woodcutting", 2),
  item("heartwood-core", "Heartwood core", "hearthwild", "woodcutting", 3),
  item("copper-ore", "Copper ore", "hearthwild", "mining", 1),
  item("tin-nugget", "Tin nugget", "hearthwild", "mining", 2),
  item(
    "kiln-token",
    "Kiln-stamped token",
    "hearthwild",
    "mining",
    4,
    "A copper trade token, stamped with a kiln mark. The settlers still accept them; nobody remembers minting one.",
  ),
  item("brook-minnow", "Brook minnow", "hearthwild", "fishing", 1),
  item("speckled-trout", "Speckled trout", "hearthwild", "fishing", 2),
  item("river-pearl", "River pearl", "hearthwild", "fishing", 3),
  item("sweetroot", "Sweetroot", "hearthwild", "foraging", 1),
  item("hearthbloom", "Hearthbloom", "hearthwild", "foraging", 2),
  item(
    "pressed-fen-lily",
    "Pressed fen-lily",
    "hearthwild",
    "foraging",
    4,
    "Dried between two stones by someone careful. The flower only grows east, where the road went under.",
  ),
  item("rat-tail", "Rat tail", "hearthwild", "combat", 1),
  item("boar-hide", "Boar hide", "hearthwild", "combat", 1),
  item("thornback-tusk", "Thornback tusk", "hearthwild", "combat", 3),
  // The Drowned Fen
  item("bog-iron", "Bog iron", "drowned-fen", "mining", 1),
  item("peat-brick", "Peat brick", "drowned-fen", "mining", 2),
  item(
    "causeway-rivet",
    "Causeway rivet",
    "drowned-fen",
    "mining",
    4,
    "Forged, not cast, and far too fine for a road. Someone paid a kiln-town smith to build this causeway.",
  ),
  item("fen-eel", "Fen eel", "drowned-fen", "fishing", 1),
  item("blind-carp", "Blind carp", "drowned-fen", "fishing", 2),
  item(
    "toll-signet",
    "Drowned toll signet",
    "drowned-fen",
    "fishing",
    4,
    "A toll-keeper's ring. The seal matches the mark on the copper tokens.",
  ),
  item("lantern-moss", "Lantern moss", "drowned-fen", "foraging", 1),
  item("fen-lily", "Fen-lily", "drowned-fen", "foraging", 2),
  item("grave-wick", "Grave-candle wick", "drowned-fen", "foraging", 3),
  item("leech-oil", "Leech oil", "drowned-fen", "combat", 1),
  item("warden-badge", "Warden's toll badge", "drowned-fen", "combat", 3),
  // The Kilnworks
  item("ashwood", "Ashwood", "kilnworks", "woodcutting", 1),
  item("smoke-cured-knot", "Smoke-cured knot", "kilnworks", "woodcutting", 2),
  item("ember-heart", "Ember heart", "kilnworks", "woodcutting", 3),
  item("ember-ore", "Ember ore", "kilnworks", "mining", 1),
  item("glassy-slag", "Glassy slag", "kilnworks", "mining", 2),
  item(
    "token-die",
    "Unfired token die",
    "kilnworks",
    "mining",
    4,
    "The stamp for the copper tokens, set aside mid-shift. Whoever left it meant to come back.",
  ),
  item("fireweed", "Fireweed", "kilnworks", "foraging", 1),
  item("kiln-salt", "Kiln salt", "kilnworks", "foraging", 2),
  item("ash-lily", "Ash-lily", "kilnworks", "foraging", 3),
  item("slag-hide", "Slag-crusted hide", "kilnworks", "combat", 1),
  item("wight-cinder", "Wight cinder", "kilnworks", "combat", 3),
];

/** Standard three-step node table plus an optional lore drop. GUESS weights. */
const table = (
  common: string,
  uncommon: string,
  rare: string,
  rareWeight = 5,
): LootEntry[] => [
  { itemId: common, weight: 70, quantity: 3 },
  { itemId: uncommon, weight: 25, quantity: 2 },
  { itemId: rare, weight: rareWeight, quantity: 1 },
];

export const NODE_LIST: readonly NodeDef[] = [
  {
    id: "hw-grove",
    regionId: "hearthwild",
    skill: "woodcutting",
    name: "Old-growth grove",
    description: "Trees older than the settlement. The bark weeps amber in summer.",
    loot: table("hearthwood-log", "amber-resin", "heartwood-core"),
  },
  {
    id: "hw-seam",
    regionId: "hearthwild",
    skill: "mining",
    name: "Copper seam",
    description: "A shallow seam the first settlers opened. Old tokens turn up in the spoil.",
    loot: table("copper-ore", "tin-nugget", "kiln-token", 2),
  },
  {
    id: "hw-stream",
    regionId: "hearthwild",
    skill: "fishing",
    name: "Quiet stream",
    description: "Runs east toward the fen, slower every year.",
    loot: table("brook-minnow", "speckled-trout", "river-pearl"),
  },
  {
    id: "hw-meadow",
    regionId: "hearthwild",
    skill: "foraging",
    name: "Meadow undergrowth",
    description: "Sweetroot and hearthbloom, and the occasional flower that shouldn't be here.",
    loot: table("sweetroot", "hearthbloom", "pressed-fen-lily", 2),
  },
  {
    id: "fen-shallows",
    regionId: "drowned-fen",
    skill: "mining",
    name: "Bog-iron shallows",
    description: "Rust-red mud over cut stone. The old causeway is right there, a hand's depth down.",
    loot: table("bog-iron", "peat-brick", "causeway-rivet", 2),
  },
  {
    id: "fen-channels",
    regionId: "drowned-fen",
    skill: "fishing",
    name: "Causeway channels",
    description: "Straight water between drowned toll posts. The fish here have no eyes.",
    loot: table("fen-eel", "blind-carp", "toll-signet", 2),
  },
  {
    id: "fen-hummocks",
    regionId: "drowned-fen",
    skill: "foraging",
    name: "Lantern hummocks",
    description: "Moss that glows over mounds the locals insist are not graves.",
    loot: table("lantern-moss", "fen-lily", "grave-wick"),
  },
  {
    id: "kw-pinewood",
    regionId: "kilnworks",
    skill: "woodcutting",
    name: "Charred pinewood",
    description: "Pines that grew back through a fire. Some trunks are still warm.",
    loot: table("ashwood", "smoke-cured-knot", "ember-heart"),
  },
  {
    id: "kw-vein",
    regionId: "kilnworks",
    skill: "mining",
    name: "Cinder vein",
    description: "Ore cut straight from the ridge into the kilns. The last cart was never unloaded.",
    loot: table("ember-ore", "glassy-slag", "token-die", 2),
  },
  {
    id: "kw-terraces",
    regionId: "kilnworks",
    skill: "foraging",
    name: "Fireweed terraces",
    description: "Kiln-town gardens gone wild, salted white by the smoke.",
    loot: table("fireweed", "kiln-salt", "ash-lily"),
  },
];

export const ENEMY_LIST: readonly EnemyDef[] = [
  {
    id: "bramble-rat",
    regionId: "hearthwild",
    name: "Bramble rat",
    description: "A little trouble in the brush.",
    level: 1,
    maxHp: 18,
    attack: 3,
    drops: [{ itemId: "rat-tail", weight: 1, quantity: 1 }],
  },
  {
    id: "thornback-boar",
    regionId: "hearthwild",
    name: "Thornback boar",
    description: "Roots up the meadow at dusk. Worth the hide.",
    level: 4,
    maxHp: 30,
    attack: 4,
    drops: [
      { itemId: "boar-hide", weight: 85, quantity: 1 },
      { itemId: "thornback-tusk", weight: 15, quantity: 1 },
    ],
  },
  {
    id: "fen-leech",
    regionId: "drowned-fen",
    name: "Fen leech",
    description: "Arm-long, patient, and fond of warm things.",
    level: 6,
    maxHp: 24,
    attack: 5,
    drops: [{ itemId: "leech-oil", weight: 1, quantity: 2 }],
  },
  {
    id: "drowned-warden",
    regionId: "drowned-fen",
    name: "Drowned warden",
    description: "Still collecting the toll. Nobody has the right coin.",
    level: 10,
    maxHp: 42,
    attack: 6,
    drops: [
      { itemId: "leech-oil", weight: 70, quantity: 1 },
      { itemId: "warden-badge", weight: 30, quantity: 1 },
    ],
  },
  {
    id: "slag-hound",
    regionId: "kilnworks",
    name: "Slag hound",
    description: "Sleeps in the cooling slag heaps. Wakes hungry.",
    level: 13,
    maxHp: 30,
    attack: 5,
    drops: [{ itemId: "slag-hide", weight: 1, quantity: 1 }],
  },
  {
    id: "kiln-wight",
    regionId: "kilnworks",
    name: "Kiln wight",
    description: "Tends a fire that should be out. Does not like visitors.",
    level: 18,
    maxHp: 60,
    attack: 9,
    drops: [
      { itemId: "slag-hide", weight: 60, quantity: 1 },
      { itemId: "wight-cinder", weight: 40, quantity: 1 },
    ],
  },
];

export const REGION_LIST: readonly RegionDef[] = [
  {
    id: "hearthwild",
    name: "The Hearthwild",
    levelBand: [1, 5],
    description:
      "A frontier clearing settled three generations ago: old trees, a copper seam, a slow stream and wild meadow.",
    arrival:
      "The settlers trade in copper tokens stamped with a kiln mark. Ask where the kiln is and they point east, at the water.",
    recovery: "Recovered at the clearing. Ready for another encounter.",
    unlock: null,
    nodes: ["hw-grove", "hw-seam", "hw-stream", "hw-meadow"],
    enemies: ["bramble-rat", "thornback-boar"],
  },
  {
    id: "drowned-fen",
    name: "The Drowned Fen",
    levelBand: [5, 12],
    description:
      "Where the east road went under. Causeway stones still run beneath the water, between toll posts nobody mans.",
    arrival:
      "The causeway was built to carry carts east to a hill town. Whatever flooded it came after the last cart.",
    recovery: "Dragged yourself onto a dry hummock. The moss lights the way back.",
    unlock: { regionId: "hearthwild", renown: 300 },
    nodes: ["fen-shallows", "fen-channels", "fen-hummocks"],
    enemies: ["fen-leech", "drowned-warden"],
  },
  {
    id: "kilnworks",
    name: "The Kilnworks",
    levelBand: [12, 20],
    description:
      "A hill town of kilns on a cooling ridge, quiet since the fen took the road. Its fires should be out. Some aren't.",
    arrival:
      "Every kiln carries the same mark as the settlers' tokens. The mint house door is open, and the work inside is half done.",
    recovery: "Came to in a cold kiln, which is lucky. Most of them are cold.",
    unlock: { regionId: "drowned-fen", renown: 600 },
    nodes: ["kw-pinewood", "kw-vein", "kw-terraces"],
    enemies: ["slag-hound", "kiln-wight"],
  },
];

const byId = <T extends { id: string }>(list: readonly T[]) =>
  Object.fromEntries(list.map((entry) => [entry.id, entry])) as Readonly<
    Record<string, T>
  >;
export const ITEMS = byId(ITEM_LIST);
export const NODES = byId(NODE_LIST);
export const ENEMIES = byId(ENEMY_LIST);
export const REGIONS = byId(REGION_LIST) as Readonly<Record<RegionId, RegionDef>>;
export const REGION_IDS = REGION_LIST.map((region) => region.id);

export function isRegionId(value: unknown): value is RegionId {
  return typeof value === "string" && Object.hasOwn(REGIONS, value);
}
/** Same rule on client and server; the server is the one that enforces it. */
export function isRegionUnlocked(
  renown: Partial<Record<RegionId, number>>,
  regionId: RegionId,
): boolean {
  const unlock = REGIONS[regionId].unlock;
  return !unlock || (renown[unlock.regionId] ?? 0) >= unlock.renown;
}
