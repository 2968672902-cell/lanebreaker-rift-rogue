import { getItem } from './data/items';
import type { HeroDef } from './data/heroes';
import type { AugmentDef, EffectId, PlayerStats, StatMods } from './types';

export interface BuffState {
  red: boolean;
  blue: boolean;
  soul: boolean;
}

export interface ComputedStats {
  stats: PlayerStats;
  effects: Set<EffectId>;
  reviveSources: number;
}

const RED_BUFF: StatMods = { regen: 6 };
const BLUE_BUFF: StatMods = { abilityHaste: 30, moveSpeedPct: 0.08 };
const DRAKE_SOUL: StatMods = { dmgAmp: 0.15, maxHp: 100 };

/** Level growth + augments + items + buffs → final stats (MOBA-style formulas). */
export function computeStats(
  hero: HeroDef,
  level: number,
  augments: AugmentDef[],
  itemIds: string[],
  buffs: BuffState
): ComputedStats {
  const lv = Math.max(0, level - 1);
  const sum: Required<StatMods> = {
    maxHp: 45 * lv,
    regen: 0.3 * lv,
    ad: 3 * lv,
    ap: 0,
    attackSpeedPct: 0.025 * lv,
    range: 0,
    moveSpeed: 0,
    moveSpeedPct: 0,
    armor: 2 * lv,
    crit: 0,
    critDmg: 0,
    lifesteal: 0,
    abilityHaste: 0,
    goldGain: 0,
    pickupRange: 0,
    apAmp: 0,
    dmgAmp: 0
  };
  const effects = new Set<EffectId>();
  let reviveSources = 0;

  const add = (mods: StatMods) => {
    for (const key of Object.keys(mods) as Array<keyof StatMods>) {
      sum[key] += mods[key] ?? 0;
    }
  };

  for (const aug of augments) {
    add(aug.mods);
    if (aug.effect) {
      effects.add(aug.effect);
      if (aug.effect === 'revive') reviveSources += 1;
    }
  }
  for (const id of itemIds) {
    const item = getItem(id);
    if (!item) continue;
    add(item.mods);
    if (item.effect) {
      effects.add(item.effect);
      if (item.effect === 'revive') reviveSources += 1;
    }
  }
  if (buffs.red) {
    add(RED_BUFF);
    effects.add('burn_on_hit');
  }
  if (buffs.blue) add(BLUE_BUFF);
  if (buffs.soul) add(DRAKE_SOUL);

  const b = hero.base;
  const stats: PlayerStats = {
    maxHp: Math.round(b.maxHp + sum.maxHp),
    regen: Number((b.regen + sum.regen).toFixed(1)),
    ad: Math.round(b.ad + sum.ad),
    ap: Math.round((b.ap + sum.ap) * (1 + sum.apAmp)),
    attackSpeed: Number(Math.min(5.5, b.attackSpeed * (1 + sum.attackSpeedPct)).toFixed(2)),
    range: Math.round(b.range + sum.range * (hero.attackKind === 'melee' ? 0.6 : 1)),
    moveSpeed: Math.round(Math.min(520, (b.moveSpeed + sum.moveSpeed) * (1 + sum.moveSpeedPct))),
    armor: Math.round(b.armor + sum.armor),
    crit: Math.min(1, b.crit + sum.crit),
    critDmg: 1.75 + sum.critDmg,
    lifesteal: sum.lifesteal,
    abilityHaste: Math.round(sum.abilityHaste),
    goldGain: sum.goldGain,
    pickupRange: 90 + sum.pickupRange,
    dmgAmp: sum.dmgAmp,
    sizeMult: effects.has('giant') ? 1.25 : 1
  };

  return { stats, effects, reviveSources };
}

/** MOBA ability-haste formula: cooldown × 100 / (100 + haste). */
export function hasteCooldown(base: number, haste: number): number {
  return (base * 100) / (100 + Math.max(0, haste));
}

/** MOBA armor formula: damage × 100 / (100 + armor). */
export function armorMitigation(raw: number, armor: number): number {
  return (raw * 100) / (100 + Math.max(0, armor));
}
