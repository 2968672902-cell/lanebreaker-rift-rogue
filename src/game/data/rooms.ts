import type { SpriteKey } from '../sprites';
import type { BiText, EnemyKind, RoomType } from '../types';

export interface EnemyCfg {
  hp: number;
  speed: number;
  r: number;
  dmg: number;
  gold: number;
  xp: number;
  size: number;
  sprite: SpriteKey;
  color: string;
  /** Scales with rooms cleared (HP, DMG, speed, attack tempo all ramp up!). */
  scaling: boolean;
  /** Heavy units ignore knockback / pulls and resist stuns. */
  heavy: boolean;
  name: BiText;
}

export const ENEMY_CFG: Record<EnemyKind, EnemyCfg> = {
  minion_melee: {
    hp: 185, speed: 158, r: 16, dmg: 56, gold: 38, xp: 16, size: 52, sprite: 'minion_melee', color: '#DC2626',
    scaling: true, heavy: false, name: { en: 'Melee Minion', zh: '近战小兵' }
  },
  minion_caster: {
    hp: 140, speed: 140, r: 15, dmg: 52, gold: 34, xp: 14, size: 50, sprite: 'minion_caster', color: '#A855F7',
    scaling: true, heavy: false, name: { en: 'Caster Minion', zh: '远程小兵' }
  },
  minion_siege: {
    hp: 720, speed: 112, r: 22, dmg: 112, gold: 145, xp: 45, size: 66, sprite: 'minion_siege', color: '#B45309',
    scaling: true, heavy: true, name: { en: 'Siege Cannon', zh: '重装炮车' }
  },
  raptor: {
    hp: 180, speed: 245, r: 15, dmg: 58, gold: 36, xp: 16, size: 52, sprite: 'jungle_raptor', color: '#F97316',
    scaling: true, heavy: false, name: { en: 'Crimson Razorbeak', zh: '赤羽锋喙鸟' }
  },
  wolf: {
    hp: 230, speed: 255, r: 16, dmg: 68, gold: 44, xp: 18, size: 54, sprite: 'void_mite', color: '#818CF8',
    scaling: true, heavy: false, name: { en: 'Gloom Murkwolf', zh: '暗影魔狼' }
  },
  krug: {
    hp: 560, speed: 122, r: 24, dmg: 88, gold: 75, xp: 30, size: 70, sprite: 'jungle_krug', color: '#78716C',
    scaling: true, heavy: true, name: { en: 'Ancient Stoneshell', zh: '远古石甲虫' }
  },
  krug_small: {
    hp: 175, speed: 172, r: 15, dmg: 48, gold: 26, xp: 11, size: 44, sprite: 'jungle_krug', color: '#A8A29E',
    scaling: true, heavy: false, name: { en: 'Pebbleshell', zh: '小石甲虫' }
  },
  red_brute: {
    hp: 2900, speed: 142, r: 36, dmg: 115, gold: 380, xp: 115, size: 116, sprite: 'jungle_red', color: '#EF4444',
    scaling: true, heavy: true, name: { en: 'Cinder Bramblebrute', zh: '绯红荆棘树怪' }
  },
  blue_sentinel: {
    hp: 2700, speed: 126, r: 36, dmg: 108, gold: 380, xp: 115, size: 116, sprite: 'jungle_blue', color: '#3B82F6',
    scaling: true, heavy: true, name: { en: 'Arcane Crest Golem', zh: '苍蓝符文魔像' }
  },
  turret: {
    hp: 5200, speed: 0, r: 40, dmg: 165, gold: 560, xp: 160, size: 150, sprite: 'turret', color: '#9333EA',
    scaling: false, heavy: true, name: { en: 'Outer Turret', zh: '外塔' }
  },
  drake: {
    hp: 7800, speed: 215, r: 46, dmg: 148, gold: 720, xp: 260, size: 160, sprite: 'drake', color: '#F97316',
    scaling: false, heavy: true, name: { en: 'Inferno Drake', zh: '炼狱亚龙' }
  },
  void_mite: {
    hp: 210, speed: 235, r: 14, dmg: 56, gold: 28, xp: 12, size: 44, sprite: 'void_mite', color: '#7C3AED',
    scaling: false, heavy: false, name: { en: 'Void Grub', zh: '虚空巢虫' }
  },
  boss_void: {
    hp: 19500, speed: 0, r: 78, dmg: 155, gold: 0, xp: 0, size: 270, sprite: 'boss_void', color: '#6D28D9',
    scaling: false, heavy: true, name: { en: 'Void Leviathan', zh: '虚空纳什巨兽' }
  }
};

export type SpawnPos = 'far' | { x: number; y: number };

export interface WaveSpec {
  delay: number;
  camp?: boolean;
  /** Scales up with additional bonus reinforcements in later rooms! */
  reinforce?: EnemyKind[];
  spawns: Array<{ kind: EnemyKind; pos: SpawnPos }>;
}

const far = (kinds: EnemyKind[]) => kinds.map((kind) => ({ kind, pos: 'far' as const }));

export const ROOM_WAVES: Record<RoomType, WaveSpec[]> = {
  start: [],
  lane: [
    {
      delay: 0.45,
      reinforce: ['minion_melee', 'minion_caster'],
      spawns: far(['minion_melee', 'minion_melee', 'minion_melee', 'minion_caster', 'minion_caster', 'minion_caster'])
    },
    {
      delay: 4.5,
      reinforce: ['minion_melee', 'wolf'],
      spawns: far(['minion_melee', 'minion_melee', 'minion_melee', 'minion_melee', 'minion_caster', 'minion_caster'])
    },
    {
      delay: 8.8,
      reinforce: ['minion_siege', 'minion_caster'],
      spawns: far([
        'minion_melee',
        'minion_melee',
        'minion_melee',
        'minion_caster',
        'minion_caster',
        'minion_siege'
      ])
    }
  ],
  jungle_red: [
    {
      delay: 0.2,
      camp: true,
      reinforce: ['raptor', 'raptor'],
      spawns: [
        { kind: 'red_brute', pos: { x: 480, y: 275 } },
        { kind: 'raptor', pos: { x: 375, y: 320 } },
        { kind: 'raptor', pos: { x: 585, y: 320 } },
        { kind: 'raptor', pos: { x: 480, y: 375 } }
      ]
    },
    {
      delay: 5.5,
      reinforce: ['wolf'],
      spawns: far(['raptor', 'raptor', 'wolf'])
    }
  ],
  jungle_blue: [
    {
      delay: 0.2,
      camp: true,
      reinforce: ['wolf', 'wolf'],
      spawns: [
        { kind: 'blue_sentinel', pos: { x: 480, y: 275 } },
        { kind: 'wolf', pos: { x: 370, y: 325 } },
        { kind: 'wolf', pos: { x: 590, y: 325 } },
        { kind: 'krug', pos: { x: 480, y: 380 } }
      ]
    },
    {
      delay: 5.8,
      reinforce: ['wolf'],
      spawns: far(['wolf', 'wolf', 'minion_caster'])
    }
  ],
  krugs: [
    {
      delay: 0.2,
      camp: true,
      reinforce: ['krug', 'raptor'],
      spawns: [
        { kind: 'krug', pos: { x: 350, y: 245 } },
        { kind: 'krug', pos: { x: 440, y: 340 } },
        { kind: 'raptor', pos: { x: 565, y: 245 } },
        { kind: 'raptor', pos: { x: 630, y: 320 } },
        { kind: 'wolf', pos: { x: 540, y: 350 } },
        { kind: 'wolf', pos: { x: 360, y: 350 } }
      ]
    },
    {
      delay: 5.4,
      reinforce: ['raptor', 'wolf'],
      spawns: far(['raptor', 'raptor', 'wolf', 'wolf'])
    }
  ],
  turret: [
    { delay: 0.2, spawns: [{ kind: 'turret', pos: { x: 480, y: 285 } }] },
    {
      delay: 0.9,
      reinforce: ['minion_melee', 'minion_caster'],
      spawns: far(['minion_melee', 'minion_melee', 'minion_melee', 'minion_caster', 'minion_caster'])
    },
    {
      delay: 6.2,
      reinforce: ['minion_siege', 'wolf'],
      spawns: far(['minion_melee', 'minion_melee', 'minion_melee', 'minion_caster', 'minion_caster', 'minion_siege'])
    }
  ],
  drake: [
    { delay: 0.65, spawns: [{ kind: 'drake', pos: { x: 480, y: 265 } }] },
    { delay: 6.5, spawns: far(['raptor', 'raptor']) }
  ],
  boss: [{ delay: 0.75, spawns: [{ kind: 'boss_void', pos: { x: 480, y: 265 } }] }]
};

export interface RoomInfo {
  title: BiText;
  objective: BiText;
  icon: string;
  color: string;
}

export const ROOM_INFO: Record<RoomType, RoomInfo> = {
  start: {
    title: { en: 'FOUNTAIN', zh: '泉水 · 基地' },
    objective: { en: 'Shop (B), then push through any door', zh: '按 B 出装，然后从任意门出征' },
    icon: '⌂',
    color: '#38BDF8'
  },
  lane: {
    title: { en: 'MINION LANE', zh: '高能兵线' },
    objective: { en: 'Crush 3 rapid minion waves', zh: '清掉三波极速兵线与炮车' },
    icon: '⚔',
    color: '#C8AA6E'
  },
  jungle_red: {
    title: { en: 'CRIMSON CAMP', zh: '绯红野区' },
    objective: { en: 'Slay the Cinder Bramblebrute for Red Buff', zh: '击杀绯红荆棘树怪，夺取红 Buff' },
    icon: '●',
    color: '#EF4444'
  },
  jungle_blue: {
    title: { en: 'AZURE CAMP', zh: '苍蓝野区' },
    objective: { en: 'Slay the Arcane Crest Golem for Blue Buff', zh: '击杀苍蓝符文魔像，夺取蓝 Buff' },
    icon: '●',
    color: '#3B82F6'
  },
  krugs: {
    title: { en: 'JUNGLE CROSSROADS', zh: '三狼 · 石甲虫 · F6' },
    objective: { en: 'Clear the raging jungle packs', zh: '清剿三狼、石甲虫与锋喙鸟群' },
    icon: '◆',
    color: '#A8A29E'
  },
  turret: {
    title: { en: 'OUTER TURRET', zh: '高地外塔' },
    objective: { en: 'Siege the turret guarding the Void Nest', zh: '推掉外塔，开启虚空巢穴' },
    icon: '♜',
    color: '#E11D48'
  },
  drake: {
    title: { en: 'DRAKE PIT', zh: '炼狱龙坑' },
    objective: { en: 'Slay the Inferno Drake for Dragon Soul', zh: '斩杀炼狱亚龙，夺取炼狱龙魂' },
    icon: '♨',
    color: '#F97316'
  },
  boss: {
    title: { en: 'VOID NEST', zh: '虚空纳什巢穴' },
    objective: { en: 'Slay the Void Leviathan before 00:00!', zh: '在倒计时结束前斩杀虚空巨兽！' },
    icon: '☠',
    color: '#A855F7'
  }
};
