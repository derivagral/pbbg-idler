/** Wire contract v2. Inputs are intentions; only the server advances state. */
import type { RegionId } from "./content.ts";
export * from "./content.ts";
export const SKILLS = ["woodcutting", "mining", "fishing", "foraging"] as const;
export type Skill = (typeof SKILLS)[number];
export type Tier = 1 | 2 | 3 | 4 | 5;
export const TICK_MS = 2_000;
export const MAX_OFFLINE_TICKS = 43_200; // 24 hours per reconciliation
/** Rarity scale for items. Drop odds live in each node's or enemy's loot table. */
export const TIERS = [
  { tier: 1, label: "Common" },
  { tier: 2, label: "Uncommon" },
  { tier: 3, label: "Rare" },
  { tier: 4, label: "Relic" },
  { tier: 5, label: "Mythic" },
] as const;
export const SKILL_INFO: Record<
  Skill,
  { name: string; resource: string; description: string }
> = {
  woodcutting: {
    name: "Woodcutting",
    resource: "Timber",
    description: "Fell and split wood.",
  },
  mining: {
    name: "Mining",
    resource: "Ore",
    description: "Work ore from rock and mud.",
  },
  fishing: {
    name: "Fishing",
    resource: "Fish",
    description: "Cast into whatever water there is.",
  },
  foraging: {
    name: "Foraging",
    resource: "Herbs",
    description: "Search the undergrowth.",
  },
};
/** Activities point at content ids in the character's current region. */
export type Activity =
  | { kind: "idle" }
  | { kind: "gather"; nodeId: string }
  | { kind: "combat"; enemyId: string };
export interface Account {
  id: string;
  username: string;
}
export interface InventoryStack {
  itemId: string;
  quantity: number;
}
export interface GameEvent {
  id: number;
  at: number;
  kind: "gather" | "combat" | "system";
  text: string;
}
export interface Character {
  id: string;
  name: string;
  regionId: RegionId;
  activity: Activity;
  hp: number;
  maxHp: number;
  skills: Record<Skill, { actions: number; items: number }>;
  inventory: InventoryStack[];
  /** Actions and kills per region; opens later regions. */
  renown: Partial<Record<RegionId, number>>;
  combat: {
    /** Current opponent; its HP persists only while it stays selected. */
    enemyId: string;
    enemyHp: number;
    enemyMaxHp: number;
    wins: number;
    defeats: number;
  };
  ticks: number;
  lastTickAt: number;
  events: GameEvent[];
}
export interface Snapshot {
  account: Account;
  character: Character | null;
  serverTime: number;
  tickMs: number;
  catchup: { ticks: number; capped: boolean };
}
export interface Credentials {
  username: string;
  password: string;
}
export interface ApiError {
  error: string;
}
/** API (same-origin cookies): POST /api/auth/register or /login -> Snapshot;
 * POST /api/auth/logout -> {ok:true}; GET /api/state -> Snapshot;
 * POST /api/character {name} -> Snapshot; POST /api/activity Activity -> Snapshot;
 * POST /api/travel {regionId} -> Snapshot (must be unlocked; sets activity to idle).
 * Username: 3–24 ASCII letters/digits/underscore. Password: 8–128 chars.
 * Character: 2–24 trimmed letters/digits/spaces/apostrophe/hyphen.
 * JSON mutations reject unknown properties, including client clocks/rewards/health.
 * 400 invalid input, 401 unauthenticated, 409 duplicate account/character.
 */
