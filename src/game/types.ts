export type Lang = 'en' | 'zh';

export interface BiText {
  en: string;
  zh: string;
}

export type HeroId = 'lancer' | 'archer' | 'exorcist';

export type Tier = 'silver' | 'gold' | 'prismatic';

export type Dir = 'n' | 's' | 'e' | 'w';

export type RoomType = 'start' | 'lane' | 'jungle_red' | 'jungle_blue' | 'krugs' | 'drake' | 'turret' | 'boss';

export type EnemyKind =
  | 'minion_melee'
  | 'minion_caster'
  | 'minion_siege'
  | 'raptor'
  | 'wolf'
  | 'krug'
  | 'krug_small'
  | 'red_brute'
  | 'blue_sentinel'
  | 'turret'
  | 'drake'
  | 'void_mite'
  | 'boss_void';

export type Phase = 'playing' | 'augment' | 'shop' | 'paused' | 'victory' | 'defeat';

export type EffectId =
  | 'burn_on_hit'
  | 'chain_arc'
  | 'thorns'
  | 'execute_bonus'
  | 'heal_on_kill'
  | 'spellblade'
  | 'phase_flash'
  | 'orbit_orbs'
  | 'multishot'
  | 'giant'
  | 'ult_hunter'
  | 'meteor'
  | 'revive'
  | 'omnivamp'
  | 'cleave'
  | 'kraken'
  | 'sunfire'
  | 'echo'
  | 'triforce';

/** Additive stat modifiers granted by augments, items and buffs. */
export interface StatMods {
  maxHp?: number;
  regen?: number;
  ad?: number;
  ap?: number;
  attackSpeedPct?: number;
  range?: number;
  moveSpeed?: number;
  moveSpeedPct?: number;
  armor?: number;
  crit?: number;
  critDmg?: number;
  lifesteal?: number;
  abilityHaste?: number;
  goldGain?: number;
  pickupRange?: number;
  apAmp?: number;
  dmgAmp?: number;
}

export interface PlayerStats {
  maxHp: number;
  regen: number;
  ad: number;
  ap: number;
  attackSpeed: number;
  range: number;
  moveSpeed: number;
  armor: number;
  crit: number;
  critDmg: number;
  lifesteal: number;
  abilityHaste: number;
  goldGain: number;
  pickupRange: number;
  dmgAmp: number;
  sizeMult: number;
}

export interface AugmentDef {
  id: string;
  tier: Tier;
  icon: string;
  name: BiText;
  desc: BiText;
  mods: StatMods;
  effect?: EffectId;
}

export type ItemKind = 'component' | 'legendary' | 'consumable';

export interface ItemDef {
  id: string;
  kind: ItemKind;
  icon: string;
  color: string;
  name: BiText;
  desc: BiText;
  cost: number;
  recipe: string[];
  mods: StatMods;
  effect?: EffectId;
}

export interface Obstacle {
  kind: 'rock' | 'bush';
  x: number;
  y: number;
  r: number;
  variant: number;
}

export interface Room {
  id: number;
  gx: number;
  gy: number;
  type: RoomType;
  dist: number;
  cleared: boolean;
  visited: boolean;
  discovered: boolean;
  doors: Record<Dir, boolean>;
  obstacles: Obstacle[];
}

export interface LeaderboardEntry {
  id: string;
  tag: string;
  heroId: HeroId;
  score: number;
  timeSeconds: number;
  victory: boolean;
  grade: Grade;
  seed: string;
  createdAt: number;
}

export type Grade = 'S+' | 'S' | 'A' | 'B' | 'C';
