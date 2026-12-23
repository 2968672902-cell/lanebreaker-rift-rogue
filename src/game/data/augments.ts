import type { SeededRng } from '../rng';
import type { AugmentDef, Tier } from '../types';

/** 24 Rune Augments — 8 Silver / 8 Gold / 8 Prismatic. Every card = stat boost (+ unique effect for Gold/Prismatic). */
export const AUGMENTS: AugmentDef[] = [
  // ---------------- SILVER ----------------
  {
    id: 'sharpened',
    tier: 'silver',
    icon: '†',
    name: { en: 'Whetstone', zh: '磨砺锋刃' },
    desc: { en: 'Sharpen every strike.', zh: '每一击都更加锋利。' },
    mods: { ad: 14 }
  },
  {
    id: 'swift',
    tier: 'silver',
    icon: '»',
    name: { en: 'Tailwind', zh: '疾风步伐' },
    desc: { en: 'Move and attack faster.', zh: '移动与攻击都更快。' },
    mods: { moveSpeedPct: 0.12, attackSpeedPct: 0.12 }
  },
  {
    id: 'tough',
    tier: 'silver',
    icon: '⛨',
    name: { en: 'Hardened Hide', zh: '坚韧皮甲' },
    desc: { en: 'Become much harder to kill.', zh: '变得更加耐打。' },
    mods: { maxHp: 150, armor: 15 }
  },
  {
    id: 'haste',
    tier: 'silver',
    icon: '⟳',
    name: { en: 'Arcane Haste', zh: '奥术急速' },
    desc: { en: 'Cast Q and R far more often.', zh: '大幅缩短 Q 与 R 的冷却。' },
    mods: { abilityHaste: 30 }
  },
  {
    id: 'goldrush',
    tier: 'silver',
    icon: '◎',
    name: { en: 'Prospector', zh: '掘金者' },
    desc: { en: 'Earn more gold and vacuum coins from further away.', zh: '获得更多金币，并从更远处吸取金币。' },
    mods: { goldGain: 0.35, pickupRange: 80 }
  },
  {
    id: 'vamp',
    tier: 'silver',
    icon: '❦',
    name: { en: 'Bloodthirst', zh: '鲜血渴望' },
    desc: { en: 'Heal from your attacks.', zh: '普攻造成伤害时回复生命。' },
    mods: { lifesteal: 0.1, ad: 5 }
  },
  {
    id: 'eagle',
    tier: 'silver',
    icon: '◉',
    name: { en: 'Hawkeye', zh: '鹰眼' },
    desc: { en: 'Reach further and strike critically more often.', zh: '攻击距离更远，暴击更频繁。' },
    mods: { range: 35, crit: 0.1 }
  },
  {
    id: 'regen',
    tier: 'silver',
    icon: '✚',
    name: { en: 'Second Breath', zh: '生生不息' },
    desc: { en: 'Regenerate health rapidly.', zh: '快速回复生命。' },
    mods: { regen: 8, maxHp: 80 }
  },

  // ---------------- GOLD ----------------
  {
    id: 'firebrand',
    tier: 'gold',
    icon: '✹',
    name: { en: 'Searing Brand', zh: '灼烧之印' },
    desc: { en: 'Attacks set enemies ablaze for 2s (12 + 1% max HP per second).', zh: '普攻点燃敌人 2 秒（每秒 12 + 1% 最大生命）。' },
    mods: { ad: 8 },
    effect: 'burn_on_hit'
  },
  {
    id: 'chain_arc',
    tier: 'gold',
    icon: '↯',
    name: { en: 'Arc Chain', zh: '连锁电弧' },
    desc: { en: 'Every 4th attack unleashes lightning that chains to 3 enemies.', zh: '每第 4 次普攻释放闪电，在 3 个敌人间弹射。' },
    mods: { attackSpeedPct: 0.1 },
    effect: 'chain_arc'
  },
  {
    id: 'thorns',
    tier: 'gold',
    icon: '✧',
    name: { en: 'Bramble Plate', zh: '荆棘之甲' },
    desc: { en: 'Enemies that hit you take damage back.', zh: '攻击你的敌人会受到反伤。' },
    mods: { armor: 30, maxHp: 100 },
    effect: 'thorns'
  },
  {
    id: 'executioner',
    tier: 'gold',
    icon: '☠',
    name: { en: 'Executioner', zh: '刽子手' },
    desc: { en: '+25% damage to enemies below 40% HP.', zh: '对生命低于 40% 的敌人造成 +25% 伤害。' },
    mods: { crit: 0.1 },
    effect: 'execute_bonus'
  },
  {
    id: 'feast',
    tier: 'gold',
    icon: '❤',
    name: { en: 'Feast', zh: '复苏之风' },
    desc: { en: 'Every kill heals you for 10 + 1.5% max HP.', zh: '每次击杀回复 10 + 1.5% 最大生命。' },
    mods: { maxHp: 60 },
    effect: 'heal_on_kill'
  },
  {
    id: 'spellblade',
    tier: 'gold',
    icon: '◈',
    name: { en: 'Spellblade', zh: '咒刃' },
    desc: { en: 'After casting a skill, your next attack deals big bonus damage.', zh: '施放技能后，下一次普攻造成大量额外伤害。' },
    mods: { ad: 10, abilityHaste: 10 },
    effect: 'spellblade'
  },
  {
    id: 'phase',
    tier: 'gold',
    icon: '✦',
    name: { en: 'Phase Flash', zh: '相位闪现' },
    desc: { en: 'Flash cooldown −50% and Flash detonates where you land.', zh: '闪现冷却 −50%，并在落点引发爆炸。' },
    mods: { moveSpeedPct: 0.05 },
    effect: 'phase_flash'
  },
  {
    id: 'orbit',
    tier: 'gold',
    icon: '❂',
    name: { en: 'Orbiting Wisps', zh: '灵能环绕' },
    desc: { en: 'Two spirit wisps orbit you, damaging enemies they touch.', zh: '两团灵火环绕自身，灼伤触碰到的敌人。' },
    mods: { ap: 15 },
    effect: 'orbit_orbs'
  },

  // ---------------- PRISMATIC ----------------
  {
    id: 'infinity',
    tier: 'prismatic',
    icon: '✪',
    name: { en: 'Endless Edge', zh: '无尽锋芒' },
    desc: { en: 'Massive critical strike chance and damage.', zh: '大幅提升暴击率与暴击伤害。' },
    mods: { crit: 0.35, critDmg: 0.5, ad: 10 }
  },
  {
    id: 'rapid_fire',
    tier: 'prismatic',
    icon: '➶',
    name: { en: 'Storm Volley', zh: '疾射风暴' },
    desc: { en: 'Ranged: +2 extra arrows. Melee / chain: hits spread to more enemies.', zh: '远程：每次额外 +2 支箭；近战/锁链：攻击波及更多敌人。' },
    mods: { attackSpeedPct: 0.4 },
    effect: 'multishot'
  },
  {
    id: 'giant',
    tier: 'prismatic',
    icon: '⬢',
    name: { en: 'Colossus', zh: '巨人化' },
    desc: { en: 'Grow 25% larger, gain huge HP and +15% damage.', zh: '体型增大 25%，获得大量生命与 +15% 伤害。' },
    mods: { maxHp: 350, dmgAmp: 0.15 },
    effect: 'giant'
  },
  {
    id: 'ult_hunter',
    tier: 'prismatic',
    icon: '☾',
    name: { en: 'Ultimate Hunter', zh: '终极猎手' },
    desc: { en: 'R cooldown −50% and R damage +50%.', zh: 'R 冷却 −50%，R 伤害 +50%。' },
    mods: { abilityHaste: 20 },
    effect: 'ult_hunter'
  },
  {
    id: 'meteor',
    tier: 'prismatic',
    icon: '☄',
    name: { en: 'Starfall', zh: '天降陨星' },
    desc: { en: 'Every 3s a meteor crashes onto a random enemy.', zh: '每 3 秒一颗陨星砸向随机敌人。' },
    mods: { ap: 20, ad: 10 },
    effect: 'meteor'
  },
  {
    id: 'guardian',
    tier: 'prismatic',
    icon: '✝',
    name: { en: 'Guardian Spirit', zh: '守护之灵' },
    desc: { en: 'Revive once with 50% HP when you would die.', zh: '受到致命伤害时复活一次，并恢复 50% 生命。' },
    mods: { armor: 25 },
    effect: 'revive'
  },
  {
    id: 'omnivamp',
    tier: 'prismatic',
    icon: '♆',
    name: { en: 'Crimson Feast', zh: '血之狂宴' },
    desc: { en: 'Big lifesteal that also works on skill damage.', zh: '大量生命偷取，并且对技能伤害同样生效。' },
    mods: { lifesteal: 0.18, ad: 10 },
    effect: 'omnivamp'
  },
  {
    id: 'cleave',
    tier: 'prismatic',
    icon: '⚒',
    name: { en: 'Rampage Cleave', zh: '狂斩' },
    desc: { en: 'Attacks splash 40% damage to enemies around the target.', zh: '普攻对目标周围敌人造成 40% 溅射伤害。' },
    mods: { ad: 15 },
    effect: 'cleave'
  }
];

export function getAugment(id: string): AugmentDef | undefined {
  return AUGMENTS.find((a) => a.id === id);
}

/** Rolls one augment per requested tier, never repeating owned / excluded augments. */
export function rollAugments(
  rng: SeededRng,
  tiers: Tier[],
  owned: Set<string>,
  exclude: Set<string> = new Set()
): AugmentDef[] {
  const result: AugmentDef[] = [];
  const used = new Set<string>([...owned, ...exclude]);
  for (const tier of tiers) {
    let pool = AUGMENTS.filter((a) => a.tier === tier && !used.has(a.id));
    if (pool.length === 0) pool = AUGMENTS.filter((a) => !used.has(a.id));
    if (pool.length === 0) pool = AUGMENTS.filter((a) => !owned.has(a.id) && !result.includes(a));
    if (pool.length === 0) continue;
    const pick = rng.pick(pool);
    result.push(pick);
    used.add(pick.id);
  }
  return result;
}
