import type { SpriteKey } from '../sprites';
import type { BiText, HeroId } from '../types';

export interface SkillInfo {
  name: BiText;
  desc: BiText;
  cooldown: number;
  icon: string;
}

export interface HeroBase {
  maxHp: number;
  regen: number;
  ad: number;
  ap: number;
  attackSpeed: number;
  range: number;
  moveSpeed: number;
  armor: number;
  crit: number;
}

export interface HeroDef {
  id: HeroId;
  sprite: SpriteKey;
  color: string;
  name: BiText;
  title: BiText;
  role: BiText;
  attackKind: 'melee' | 'ranged' | 'lash';
  base: HeroBase;
  passive: BiText;
  q: SkillInfo;
  r: SkillInfo;
  ratings: { damage: number; toughness: number; mobility: number; difficulty: number };
}

/**
 * Three original champions. Kits are built from classic MOBA archetypes
 * (spear fighter / spirit marksman / chain exorcist) with original names and art.
 */
export const HEROES: Record<HeroId, HeroDef> = {
  lancer: {
    id: 'lancer',
    sprite: 'hero_lancer',
    color: '#6EA8FF',
    name: { en: 'VARRO', zh: '瓦罗' },
    title: { en: 'The Seneschal Spear', zh: '巡卫长枪' },
    role: { en: 'Fighter · Melee', zh: '战士 · 近战' },
    attackKind: 'melee',
    base: { maxHp: 740, regen: 4.5, ad: 32, ap: 0, attackSpeed: 2.1, range: 118, moveSpeed: 300, armor: 32, crit: 0.08 },
    passive: {
      en: 'Auto-sweeps every enemy in a wide arc. Every 3rd strike knocks foes up, deals 150% damage and heals 3% max HP.',
      zh: '自动横扫身前扇形内的所有敌人。每第 3 击将敌人击飞，造成 150% 伤害并回复 3% 最大生命。'
    },
    q: {
      name: { en: 'Valiant Charge', zh: '破阵冲锋' },
      desc: {
        en: 'Charge the nearest enemy, stun everything around the landing spot and gain +60% attack speed for 3s.',
        zh: '冲向最近的敌人，落地眩晕周围敌人，并获得 3 秒 +60% 攻速。'
      },
      cooldown: 7,
      icon: '⚔'
    },
    r: {
      name: { en: 'Crescent Guard', zh: '新月守护' },
      desc: {
        en: 'Sweep the spear in a full circle: huge damage (+12% of current HP), knocks all foes away and grants 40% damage reduction for 4s.',
        zh: '长枪横扫一周：造成巨额伤害（附加目标当前生命 12%），击退所有敌人，并获得 4 秒 40% 减伤。'
      },
      cooldown: 28,
      icon: '☾'
    },
    ratings: { damage: 3, toughness: 5, mobility: 3, difficulty: 1 }
  },
  archer: {
    id: 'archer',
    sprite: 'hero_archer',
    color: '#7DE3FF',
    name: { en: 'CHENLAN', zh: '澄岚' },
    title: { en: 'The Spirit Bow', zh: '灵弓游侠' },
    role: { en: 'Marksman · Ranged', zh: '射手 · 远程' },
    attackKind: 'ranged',
    base: { maxHp: 580, regen: 3.5, ad: 28, ap: 0, attackSpeed: 2.0, range: 370, moveSpeed: 315, armor: 20, crit: 0.1 },
    passive: {
      en: 'Auto-fires spirit arrows at the nearest enemy. Every 4th shot splits into a 3-arrow volley.',
      zh: '自动向最近的敌人射出灵箭，每第 4 箭分裂为 3 支齐射。'
    },
    q: {
      name: { en: 'Spirit Step', zh: '灵步翻滚' },
      desc: {
        en: 'Tumble in your move direction. Your next 3 arrows pierce through enemies and deal +40% damage.',
        zh: '朝移动方向翻滚，接下来 3 支箭穿透敌人并造成 +40% 伤害。'
      },
      cooldown: 5,
      icon: '➹'
    },
    r: {
      name: { en: 'Thousand-Arrow Rain', zh: '千灵箭雨' },
      desc: {
        en: 'Call down a storm of spirit arrows on the densest group of enemies.',
        zh: '在敌人最密集处降下灵箭箭雨。'
      },
      cooldown: 25,
      icon: '☄'
    },
    ratings: { damage: 5, toughness: 2, mobility: 4, difficulty: 3 }
  },
  exorcist: {
    id: 'exorcist',
    sprite: 'hero_exorcist',
    color: '#FF9A4D',
    name: { en: 'ROAK', zh: '洛珂' },
    title: { en: 'The Ember Exorcist', zh: '烬锁驱魔人' },
    role: { en: 'Battle Mage · Mid-range', zh: '法斗 · 中距离' },
    attackKind: 'lash',
    base: { maxHp: 660, regen: 4, ad: 24, ap: 28, attackSpeed: 1.9, range: 255, moveSpeed: 305, armor: 26, crit: 0.08 },
    passive: {
      en: 'Auto-lashes enemies with a burning chain that brands them. 3 brands explode in an ember burst.',
      zh: '燃烧锁链自动鞭笞敌人并留下烬印，叠满 3 层引发爆燃。'
    },
    q: {
      name: { en: 'Soul Hook', zh: '锁魂拉拽' },
      desc: {
        en: 'Hurl chains in a cone, pulling enemies toward you, slowing them and adding a brand.',
        zh: '向前方扇形甩出锁链，将敌人拉向自己、减速并附加 1 层烬印。'
      },
      cooldown: 6,
      icon: '⛓'
    },
    r: {
      name: { en: 'Exorcism Field', zh: '驱魔领域' },
      desc: {
        en: 'Ignite a 4s field around you that burns and slows enemies, then detonates every brand for double damage.',
        zh: '点燃持续 4 秒的驱魔领域，持续灼烧并减速敌人，结束时引爆所有烬印造成双倍伤害。'
      },
      cooldown: 26,
      icon: '✺'
    },
    ratings: { damage: 4, toughness: 3, mobility: 3, difficulty: 2 }
  }
};

export const HERO_ORDER: HeroId[] = ['lancer', 'archer', 'exorcist'];
