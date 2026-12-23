import { MAX_ITEMS } from '../constants';
import type { ItemDef } from '../types';

/** MOBA-style shop: cheap components that combine into legendaries (owned components discount the price). */
export const ITEMS: ItemDef[] = [
  // ---------------- COMPONENTS ----------------
  {
    id: 'long_sword',
    kind: 'component',
    icon: '†',
    color: '#94A3B8',
    name: { en: 'Iron Shortsword', zh: '铁锋短剑' },
    desc: { en: 'A reliable blade.', zh: '可靠的短剑。' },
    cost: 350,
    recipe: [],
    mods: { ad: 10 }
  },
  {
    id: 'dagger',
    kind: 'component',
    icon: '‡',
    color: '#FBBF24',
    name: { en: 'Gale Dagger', zh: '疾风匕首' },
    desc: { en: 'Light and quick.', zh: '轻巧迅捷。' },
    cost: 300,
    recipe: [],
    mods: { attackSpeedPct: 0.15 }
  },
  {
    id: 'ruby',
    kind: 'component',
    icon: '◆',
    color: '#EF4444',
    name: { en: 'Ruby Shard', zh: '赤红晶石' },
    desc: { en: 'Pulses with vitality.', zh: '蕴含生命力的晶石。' },
    cost: 400,
    recipe: [],
    mods: { maxHp: 160 }
  },
  {
    id: 'tome',
    kind: 'component',
    icon: '❖',
    color: '#8B5CF6',
    name: { en: 'Amplifying Codex', zh: '增幅法典' },
    desc: { en: 'Arcane knowledge.', zh: '奥术知识。' },
    cost: 400,
    recipe: [],
    mods: { ap: 20 }
  },
  {
    id: 'cloth',
    kind: 'component',
    icon: '⛨',
    color: '#A3A3A3',
    name: { en: 'Cloth Ward', zh: '布甲护符' },
    desc: { en: 'Basic protection.', zh: '基础防护。' },
    cost: 300,
    recipe: [],
    mods: { armor: 15 }
  },
  {
    id: 'boots',
    kind: 'component',
    icon: '»',
    color: '#38BDF8',
    name: { en: 'Light Boots', zh: '轻灵之靴' },
    desc: { en: 'Run faster.', zh: '跑得更快。' },
    cost: 300,
    recipe: [],
    mods: { moveSpeed: 25 }
  },
  {
    id: 'kindle',
    kind: 'component',
    icon: '✦',
    color: '#22D3EE',
    name: { en: 'Kindle Chip', zh: '灵思晶片' },
    desc: { en: 'Faster skill rotations.', zh: '更快的技能循环。' },
    cost: 400,
    recipe: [],
    mods: { abilityHaste: 15 }
  },
  {
    id: 'cloak',
    kind: 'component',
    icon: '❦',
    color: '#F472B6',
    name: { en: 'Agile Cloak', zh: '灵巧披风' },
    desc: { en: 'Find the weak spot.', zh: '直击要害。' },
    cost: 450,
    recipe: [],
    mods: { crit: 0.15 }
  },

  // ---------------- LEGENDARIES ----------------
  {
    id: 'edge',
    kind: 'legendary',
    icon: '✪',
    color: '#F59E0B',
    name: { en: 'Skysunder Blade', zh: '裂空之刃' },
    desc: { en: 'Critical strikes deal massively more damage.', zh: '暴击伤害大幅提升。' },
    cost: 1300,
    recipe: ['long_sword', 'cloak'],
    mods: { ad: 30, crit: 0.2, critDmg: 0.4 }
  },
  {
    id: 'kraken',
    kind: 'legendary',
    icon: '⚓',
    color: '#0EA5E9',
    name: { en: 'Tidecleaver', zh: '斩海连弩' },
    desc: { en: 'Every 3rd attack deals 60 bonus true damage.', zh: '每第 3 次普攻额外造成 60 点真实伤害。' },
    cost: 1200,
    recipe: ['dagger', 'long_sword'],
    mods: { ad: 15, attackSpeedPct: 0.25 },
    effect: 'kraken'
  },
  {
    id: 'bloodreaper',
    kind: 'legendary',
    icon: '☽',
    color: '#DC2626',
    name: { en: 'Bloodreaper', zh: '饮血魔镰' },
    desc: { en: 'Heal for 15% of the damage your attacks deal.', zh: '普攻伤害的 15% 转化为生命。' },
    cost: 1200,
    recipe: ['long_sword', 'ruby'],
    mods: { ad: 22, lifesteal: 0.15, maxHp: 100 }
  },
  {
    id: 'sunfire',
    kind: 'legendary',
    icon: '☀',
    color: '#F97316',
    name: { en: 'Sunflare Mantle', zh: '日炎斗篷' },
    desc: { en: 'Burns nearby enemies every 0.5s.', zh: '每 0.5 秒灼烧周围敌人。' },
    cost: 1100,
    recipe: ['ruby', 'cloth'],
    mods: { maxHp: 300, armor: 30 },
    effect: 'sunfire'
  },
  {
    id: 'doomcrown',
    kind: 'legendary',
    icon: '♛',
    color: '#7C3AED',
    name: { en: 'Doomcrown', zh: '灭世法冠' },
    desc: { en: 'A colossal boost to ability power.', zh: '极大提升法术强度。' },
    cost: 1300,
    recipe: ['tome', 'tome'],
    mods: { ap: 70, dmgAmp: 0.05 }
  },
  {
    id: 'echo',
    kind: 'legendary',
    icon: '✺',
    color: '#A78BFA',
    name: { en: 'Echo Grimoire', zh: '回响法典' },
    desc: { en: 'Your skills trigger an extra arcane explosion.', zh: '技能命中时额外引发一次奥术爆炸。' },
    cost: 1100,
    recipe: ['tome', 'kindle'],
    mods: { ap: 35, abilityHaste: 20 },
    effect: 'echo'
  },
  {
    id: 'swiftstride',
    kind: 'legendary',
    icon: '➹',
    color: '#38BDF8',
    name: { en: 'Swiftstride Boots', zh: '疾行之靴' },
    desc: { en: 'Top movement speed and a little attack speed.', zh: '极快的移动速度，附带少量攻速。' },
    cost: 750,
    recipe: ['boots'],
    mods: { moveSpeed: 55, attackSpeedPct: 0.1 }
  },
  {
    id: 'seraph',
    kind: 'legendary',
    icon: '✝',
    color: '#FDE68A',
    name: { en: 'Seraph Idol', zh: '守护天使像' },
    desc: { en: 'Revive once with 50% HP.', zh: '阵亡时复活一次，恢复 50% 生命。' },
    cost: 1300,
    recipe: ['cloth', 'long_sword'],
    mods: { ad: 20, armor: 25 },
    effect: 'revive'
  },
  {
    id: 'trinity',
    kind: 'legendary',
    icon: '▲',
    color: '#FACC15',
    name: { en: 'Trinity Edge', zh: '三相之力' },
    desc: { en: 'After a skill, your next attack deals +200% base damage.', zh: '施放技能后，下一次普攻造成 +200% 基础攻击伤害。' },
    cost: 1400,
    recipe: ['dagger', 'kindle', 'ruby'],
    mods: { ad: 20, attackSpeedPct: 0.25, maxHp: 200, abilityHaste: 20 },
    effect: 'triforce'
  },

  // ---------------- CONSUMABLE ----------------
  {
    id: 'potion',
    kind: 'consumable',
    icon: '⚱',
    color: '#DC2626',
    name: { en: 'Health Potion', zh: '生命药水' },
    desc: { en: 'Instantly restore 150 HP.', zh: '立即回复 150 生命。' },
    cost: 50,
    recipe: [],
    mods: {}
  }
];

export function getItem(id: string): ItemDef | undefined {
  return ITEMS.find((i) => i.id === id);
}

export interface PurchaseQuote {
  cost: number;
  /** Inventory indices that will be consumed as recipe components. */
  consume: number[];
  slotsAfter: number;
}

/** Price after recipe discounts: owned components are consumed and subtracted from the price. */
export function quotePurchase(item: ItemDef, inventory: string[]): PurchaseQuote {
  const consume: number[] = [];
  let cost = item.cost;
  for (const compId of item.recipe) {
    const idx = inventory.findIndex((id, i) => id === compId && !consume.includes(i));
    if (idx >= 0) {
      consume.push(idx);
      cost -= getItem(compId)?.cost ?? 0;
    }
  }
  const slotsAfter = item.kind === 'consumable' ? inventory.length : inventory.length - consume.length + 1;
  return { cost: Math.max(0, cost), consume, slotsAfter };
}

export function canAfford(item: ItemDef, inventory: string[], gold: number): boolean {
  const q = quotePurchase(item, inventory);
  return gold >= q.cost && q.slotsAfter <= MAX_ITEMS;
}
