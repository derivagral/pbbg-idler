import { randomBytes, randomUUID } from "node:crypto";
import {
  ENEMIES,
  ITEMS,
  ITEM_LIST,
  MAX_OFFLINE_TICKS,
  NODES,
  PLAYER_BASE,
  REGIONS,
  RENOWN_PER_ACTION,
  SKILLS,
  SKILL_INFO,
  START_REGION,
  TICK_MS,
  type Activity,
  type Character,
  type GameEvent,
  type LootEntry,
  type RegionId,
  type Skill,
} from "@idler/contracts";

/** Bump when the stored shape changes, and add a step to `loadState`. */
export const STATE_VERSION = 2;
/** Private persisted fields never appear on the wire. */
export interface StoredCharacter {
  version: number;
  character: Character;
  rng: number;
  eventSeq: number;
}
export function addEvent(
  state: StoredCharacter,
  at: number,
  kind: GameEvent["kind"],
  text: string,
) {
  state.character.events.push({ id: ++state.eventSeq, at, kind, text });
  if (state.character.events.length > 30) state.character.events.shift();
}
/** Parse a stored blob and upgrade it to the current STATE_VERSION. */
export function loadState(json: string): StoredCharacter {
  const state = JSON.parse(json) as StoredCharacter;
  // v0 -> v1: blobs written before versioning carry no version field.
  state.version ??= 1;
  if (state.version > STATE_VERSION)
    throw new Error(`Unknown character state version ${state.version}`);
  if (state.version === 1) upgradeV1(state);
  return state;
}
export function createCharacter(name: string, at: number): StoredCharacter {
  const region = REGIONS[START_REGION];
  const firstEnemy = ENEMIES[region.enemies[0]];
  const state: StoredCharacter = {
    version: STATE_VERSION,
    rng: randomBytes(4).readUInt32LE() || 1,
    eventSeq: 0,
    character: {
      id: randomUUID(),
      name,
      regionId: region.id,
      activity: { kind: "idle" },
      hp: PLAYER_BASE.maxHp,
      maxHp: PLAYER_BASE.maxHp,
      skills: Object.fromEntries(
        SKILLS.map((skill) => [skill, { actions: 0, items: 0 }]),
      ) as Character["skills"],
      inventory: [],
      renown: { [region.id]: 0 },
      combat: {
        enemyId: firstEnemy.id,
        enemyHp: firstEnemy.maxHp,
        enemyMaxHp: firstEnemy.maxHp,
        wins: 0,
        defeats: 0,
      },
      ticks: 0,
      lastTickAt: at,
      events: [],
    },
  };
  addEvent(state, at, "system", `${name} arrived in ${region.name}.`);
  addEvent(state, at, "system", region.arrival);
  return state;
}
function random(state: StoredCharacter): number {
  let n = state.rng;
  n ^= n << 13;
  n ^= n >>> 17;
  n ^= n << 5;
  state.rng = n >>> 0;
  return state.rng / 0x1_0000_0000;
}
/** Inventory order follows content order: region, then source, then rarity. */
const ITEM_ORDER = new Map(ITEM_LIST.map((item, index) => [item.id, index]));
function roll(state: StoredCharacter, table: readonly LootEntry[]): LootEntry {
  let total = 0;
  for (const entry of table) total += entry.weight;
  let n = random(state) * total;
  for (const entry of table) if ((n -= entry.weight) < 0) return entry;
  return table[table.length - 1];
}
function grant(character: Character, itemId: string, quantity: number) {
  const stack = character.inventory.find((entry) => entry.itemId === itemId);
  if (stack) {
    stack.quantity += quantity;
    return;
  }
  character.inventory.push({ itemId, quantity });
  character.inventory.sort(
    (a, b) => ITEM_ORDER.get(a.itemId)! - ITEM_ORDER.get(b.itemId)!,
  );
}
function earnRenown(character: Character) {
  const id = character.regionId;
  character.renown[id] = (character.renown[id] ?? 0) + RENOWN_PER_ACTION;
}
/** One roll on the node's own loot table. No input from clients. */
function gather(state: StoredCharacter, nodeId: string, at: number) {
  const character = state.character;
  const node = NODES[nodeId];
  const reward = roll(state, node.loot);
  const item = ITEMS[reward.itemId];
  grant(character, item.id, reward.quantity);
  character.skills[node.skill].actions++;
  character.skills[node.skill].items += reward.quantity;
  earnRenown(character);
  addEvent(
    state,
    at,
    "gather",
    item.flavor
      ? `Found ${item.name.toLowerCase()} at the ${node.name.toLowerCase()}. ${item.flavor}`
      : `Gathered ${reward.quantity} ${item.name.toLowerCase()} (T${item.tier}).`,
  );
}
function fight(state: StoredCharacter, at: number) {
  const character = state.character;
  const combat = character.combat;
  const enemy = ENEMIES[combat.enemyId];
  if (character.hp <= 0) {
    character.hp = character.maxHp;
    combat.enemyHp = combat.enemyMaxHp;
    addEvent(state, at, "combat", REGIONS[character.regionId].recovery);
    return;
  }
  if (combat.enemyHp <= 0) combat.enemyHp = combat.enemyMaxHp;
  combat.enemyHp = Math.max(0, combat.enemyHp - PLAYER_BASE.attack);
  if (combat.enemyHp === 0) {
    combat.wins++;
    earnRenown(character);
    const drop = roll(state, enemy.drops);
    grant(character, drop.itemId, drop.quantity);
    addEvent(
      state,
      at,
      "combat",
      `Defeated a ${enemy.name.toLowerCase()}. Took ${drop.quantity} ${ITEMS[drop.itemId].name.toLowerCase()}.`,
    );
    return;
  }
  character.hp = Math.max(0, character.hp - enemy.attack);
  if (character.hp === 0) {
    combat.defeats++;
    addEvent(
      state,
      at,
      "combat",
      `The ${enemy.name.toLowerCase()} won. Recovering next tick.`,
    );
  } else {
    addEvent(
      state,
      at,
      "combat",
      `Hit the ${enemy.name.toLowerCase()} for ${PLAYER_BASE.attack}. It struck back for ${enemy.attack}.`,
    );
  }
}
export function reconcile(
  state: StoredCharacter,
  now: number,
): { ticks: number; capped: boolean } {
  const character = state.character;
  const elapsedTicks = Math.max(
    0,
    Math.floor((now - character.lastTickAt) / TICK_MS),
  );
  const ticks = Math.min(elapsedTicks, MAX_OFFLINE_TICKS);
  const capped = elapsedTicks > ticks;
  // Drop older full ticks, retaining the remainder and processing the most recent day.
  if (capped) character.lastTickAt += (elapsedTicks - ticks) * TICK_MS;
  for (let i = 0; i < ticks; i++) {
    character.lastTickAt += TICK_MS;
    character.ticks++;
    if (character.activity.kind === "gather")
      gather(state, character.activity.nodeId, character.lastTickAt);
    else if (character.activity.kind === "combat")
      fight(state, character.lastTickAt);
    else
      character.hp = Math.min(
        character.maxHp,
        character.hp + PLAYER_BASE.restHeal,
      );
  }
  if (capped)
    addEvent(
      state,
      now,
      "system",
      "Offline progress was limited to the most recent 24 hours.",
    );
  return { ticks, capped };
}
/** True when the activity targets content in the character's current region. */
export function activityAvailable(character: Character, activity: Activity) {
  const region = REGIONS[character.regionId];
  if (activity.kind === "gather") return region.nodes.includes(activity.nodeId);
  if (activity.kind === "combat")
    return region.enemies.includes(activity.enemyId);
  return true;
}
export function activityLabel(activity: Activity) {
  return activity.kind === "gather"
    ? `${SKILL_INFO[NODES[activity.nodeId].skill].name}: ${NODES[activity.nodeId].name}`
    : activity.kind === "combat"
      ? `Auto-combat: ${ENEMIES[activity.enemyId].name}`
      : "Rest";
}
export function selectActivity(
  state: StoredCharacter,
  activity: Activity,
  now: number,
) {
  const character = state.character;
  character.activity = activity;
  // Settle under the old action before calling this. No banked partial ticks on a switch.
  character.lastTickAt = Math.max(character.lastTickAt, now);
  // A new opponent starts fresh; re-selecting the same one keeps its wounds.
  if (activity.kind === "combat" && activity.enemyId !== character.combat.enemyId) {
    const enemy = ENEMIES[activity.enemyId];
    character.combat.enemyId = enemy.id;
    character.combat.enemyHp = enemy.maxHp;
    character.combat.enemyMaxHp = enemy.maxHp;
  }
  addEvent(state, now, "system", `${activityLabel(activity)} selected.`);
}
/** Move to an unlocked region. Settle first; the character arrives resting. */
export function travel(state: StoredCharacter, regionId: RegionId, now: number) {
  const character = state.character;
  const region = REGIONS[regionId];
  const firstVisit = character.renown[regionId] === undefined;
  character.regionId = regionId;
  character.activity = { kind: "idle" };
  character.lastTickAt = Math.max(character.lastTickAt, now);
  character.renown[regionId] ??= 0;
  const enemy = ENEMIES[region.enemies[0]];
  character.combat.enemyId = enemy.id;
  character.combat.enemyHp = enemy.maxHp;
  character.combat.enemyMaxHp = enemy.maxHp;
  addEvent(state, now, "system", `Travelled to ${region.name}.`);
  if (firstVisit) addEvent(state, now, "system", region.arrival);
}

/** v1 -> v2: one fixed tile and tiered skill resources become region content. */
const V1_NODE_BY_SKILL: Record<Skill, string> = {
  woodcutting: "hw-grove",
  mining: "hw-seam",
  fishing: "hw-stream",
  foraging: "hw-meadow",
};
/** The slice's only enemy. */
const V1_ENEMY = REGIONS[START_REGION].enemies[0];
interface V1Character {
  tileId?: string;
  activity: { kind: string; skill?: Skill };
  inventory: { skill: Skill; tier: number; quantity: number }[];
  combat: { enemyName?: string; wins: number };
  skills: Character["skills"];
}
function upgradeV1(state: StoredCharacter) {
  const old = state.character as unknown as V1Character;
  const character = state.character;
  delete old.tileId;
  delete old.combat.enemyName;
  character.regionId = START_REGION;
  if (old.activity.kind === "gather")
    character.activity = { kind: "gather", nodeId: V1_NODE_BY_SKILL[old.activity.skill!] };
  else if (old.activity.kind === "combat")
    character.activity = { kind: "combat", enemyId: V1_ENEMY };
  character.combat.enemyId = V1_ENEMY;
  // Old T1 -> common, T2-3 -> uncommon, T4-5 -> the node's rare drop.
  const inventory = old.inventory;
  character.inventory = [];
  for (const stack of inventory) {
    const loot = NODES[V1_NODE_BY_SKILL[stack.skill]].loot;
    const slot = stack.tier === 1 ? 0 : stack.tier <= 3 ? 1 : 2;
    grant(character, loot[slot].itemId, stack.quantity);
  }
  const actions = SKILLS.reduce((sum, skill) => sum + old.skills[skill].actions, 0);
  character.renown = { [START_REGION]: actions + old.combat.wins };
  state.version = 2;
}
