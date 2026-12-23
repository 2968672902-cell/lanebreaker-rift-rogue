import { sfx } from './audio';
import {
  DOOR_HALF,
  FOUNTAIN,
  H,
  INNER,
  MAX_ITEMS,
  MAX_LEVEL,
  SHOPKEEPER,
  START_SPAWN,
  STARTING_GOLD,
  TIME_LIMIT,
  W
} from './constants';
import { rollAugments } from './data/augments';
import { HEROES } from './data/heroes';
import { canAfford, getItem, quotePurchase } from './data/items';
import { ENEMY_CFG, ROOM_INFO, ROOM_WAVES } from './data/rooms';
import { DIR_VEC, DIRS, generateMap, OPPOSITE } from './mapgen';
import { SeededRng } from './rng';
import { armorMitigation, type BuffState, computeStats, hasteCooldown } from './stats';
import type {
  AugmentDef,
  BiText,
  Dir,
  EffectId,
  EnemyKind,
  HeroId,
  Phase,
  PlayerStats,
  Room,
  Tier
} from './types';

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  qPressed: boolean;
  rPressed: boolean;
  flashPressed: boolean;
}

export interface PlayerEntity {
  heroId: HeroId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingLeft: boolean;
  moveAngle: number;
  aimAngle: number;
  r: number;
  hp: number;
  level: number;
  xp: number;
  xpNext: number;
  gold: number;
  goldEarned: number;
  inBush: boolean;
  walkPhase: number;
  hitFlash: number;
  invulnTimer: number;
  rootTimer: number;
  slowTimer: number;
  damageVignette: number;
  // Attack & kit timers
  attackCd: number;
  attackSwingTimer: number;
  attackCount: number;
  autoTargetId: number | null;
  skillAnim: 'none' | 'q' | 'r' | 'flash';
  skillAnimTimer: number;
  qCd: number;
  rCd: number;
  flashCd: number;
  qBuffer: number;
  rBuffer: number;
  flashBuffer: number;
  // Hero-specific buffs
  valiantAsTimer: number; // Varro Q AS buff
  crescentGuardTimer: number; // Varro R DR aura
  pierceShotsLeft: number; // Chenlan Q empowered arrows
  exorcismTimer: number; // Roak R burning field
  exorcismTick: number;
  // Active dash state
  dashTimer: number;
  dashVx: number;
  dashVy: number;
  dashOnEnd: 'none' | 'varro_q';
  // Augment & item runtime states
  spellbladeReady: boolean;
  triforceReady: boolean;
  revivesUsed: number;
  orbitAngle: number;
  sunfireTimer: number;
  meteorTimer: number;
  // Recall channel
  recallTimer: number;
  // Build
  augments: AugmentDef[];
  items: string[];
  buffs: BuffState;
  stats: PlayerStats;
  effects: Set<EffectId>;
  reviveSources: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingLeft: boolean;
  r: number;
  hp: number;
  maxHp: number;
  dmg: number;
  speed: number;
  gold: number;
  xp: number;
  asleep: boolean;
  attackCd: number;
  attackAnimTimer: number;
  lungeTimer: number;
  lungeVx: number;
  lungeVy: number;
  rateScale: number;
  patternCd: number;
  patternIdx: number;
  walkPhase: number;
  hitFlash: number;
  stunTimer: number;
  slowTimer: number;
  burnTimer: number;
  burnTick: number;
  burnDps: number;
  brands: number; // Roak Ember Brand stacks (max 3)
  turretRamp: number; // escalating turret hits
  turretLocked: boolean;
  bossPhase: 1 | 2;
  beamAngle: number;
  beamTimer: number;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  kind: 'arrow' | 'spear_wave' | 'minion_orb' | 'siege_shell' | 'turret_shot' | 'fireball' | 'acid' | 'void_bolt';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  color: string;
  life: number;
  pierce: number;
  crit: boolean;
  hitIds: Set<number>;
  trail: Array<{ x: number; y: number }>;
}

export interface CoinDrop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  life: number;
  magnetized: boolean;
}

export interface TelegraphZone {
  id: number;
  kind: 'drake_fire' | 'drake_slam' | 'boss_spike' | 'boss_line' | 'arrow_rain' | 'meteor' | 'rupture_spikes' | 'rift_line';
  fromPlayer: boolean;
  x: number;
  y: number;
  r: number;
  angle?: number;
  length?: number;
  width?: number;
  timer: number;
  maxTimer: number;
  eruptTimer?: number; // stays visible briefly after erupting (e.g. Cho'Gath Q spikes!)
  erupted?: boolean;
  dmg: number;
  color: string;
  ticksLeft?: number;
}

/** Persistent ground hazard pools (bubbling acid/lava puddles) and armed shadow snare traps! */
export interface GroundTrap {
  id: number;
  kind: 'acid_pool' | 'lava_pool' | 'snare_trap';
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  dmg: number;
  triggered: boolean;
  color: string;
}

export interface SlashArc {
  x: number;
  y: number;
  angle: number;
  arc: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ChainWhip {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface RingVfx {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface PendingWave {
  delay: number;
  camp: boolean;
  reinforce?: EnemyKind[];
  spawns: Array<{ kind: EnemyKind; pos: 'far' | { x: number; y: number } }>;
  done: boolean;
}

export interface HudSnapshot {
  phase: Phase;
  attract: boolean;
  seed: string;
  heroId: HeroId;
  timeRemaining: number;
  elapsedSeconds: number;
  score: number;
  kills: number;
  cs: number;
  roomsCleared: number;
  totalCombatRooms: number;
  currentRoomId: number;
  rooms: Room[];
  roomLocked: boolean;
  roomTitle: BiText;
  roomObjective: BiText;
  bannerText: BiText;
  bannerTimer: number;
  // Major target bar (Turret / Drake / Boss)
  majorName: BiText | null;
  majorHp: number;
  majorMaxHp: number;
  majorPhase: 1 | 2;
  // Player HUD
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpNext: number;
  gold: number;
  goldEarned: number;
  inBush: boolean;
  inFountain: boolean;
  nearShop: boolean;
  recalling: boolean;
  recallProgress: number;
  qCd: number;
  qMaxCd: number;
  rCd: number;
  rMaxCd: number;
  flashCd: number;
  flashMaxCd: number;
  stats: PlayerStats;
  buffs: BuffState;
  items: string[];
  augments: AugmentDef[];
  draftChoices: AugmentDef[];
  rerollsLeft: number;
  damageDealt: number;
  damageTaken: number;
  damageVignette: number;
  hasReviveLeft: boolean;
}

export class GameEngine {
  phase: Phase = 'playing';
  attract: boolean;
  seed: string;
  rng: SeededRng;

  rooms: Room[] = [];
  currentRoomId = 0;
  roomElapsed = 0;
  roomLocked = false;
  pendingWaves: PendingWave[] = [];
  doorCooldown = 0;

  player!: PlayerEntity;
  enemies: EnemyEntity[] = [];
  projectiles: Projectile[] = [];
  coins: CoinDrop[] = [];
  zones: TelegraphZone[] = [];
  traps: GroundTrap[] = [];
  slashes: SlashArc[] = [];
  whips: ChainWhip[] = [];
  rings: RingVfx[] = [];
  particles: Particle[] = [];
  floats: FloatText[] = [];

  draftChoices: AugmentDef[] = [];
  rerollsLeft = 1;
  pendingDraftAfterClear = false;
  clearPauseTimer = 0;

  elapsedSeconds = 0;
  globalTime = 0;
  score = 0;
  kills = 0;
  cs = 0;
  roomsCleared = 0;
  damageDealt = 0;
  damageTaken = 0;

  bannerText: BiText = { en: '', zh: '' };
  bannerTimer = 0;
  screenShake = 0;
  hitstop = 0;

  private nextId = 1;
  private orbitHitCds = new Map<number, number>();
  private attractAngle = 0;
  private attractDecision = 0;

  constructor(heroId: HeroId = 'lancer', seed = 'C9-BOOTH', attract = false) {
    this.seed = seed;
    this.rng = new SeededRng(seed);
    this.attract = attract;
    this.initRun(heroId, seed, attract);
  }

  initRun(heroId: HeroId, seed: string, attract = false): void {
    this.seed = seed;
    this.rng = new SeededRng(seed);
    this.attract = attract;
    this.phase = 'playing';
    this.rooms = generateMap(this.rng);
    this.elapsedSeconds = 0;
    this.score = 0;
    this.kills = 0;
    this.cs = 0;
    this.roomsCleared = 0;
    this.damageDealt = 0;
    this.damageTaken = 0;
    this.draftChoices = [];
    this.rerollsLeft = 1;
    this.pendingDraftAfterClear = false;
    this.clearPauseTimer = 0;
    this.screenShake = 0;
    this.hitstop = 0;
    this.rings = [];
    this.particles = [];
    this.floats = [];
    this.slashes = [];
    this.whips = [];
    this.orbitHitCds.clear();

    const hero = HEROES[heroId];
    const buffs: BuffState = { red: false, blue: false, soul: false };
    const computed = computeStats(hero, 1, [], [], buffs);

    this.player = {
      heroId,
      x: START_SPAWN.x,
      y: START_SPAWN.y,
      vx: 0,
      vy: 0,
      facingLeft: false,
      moveAngle: 0,
      aimAngle: 0,
      r: 20,
      hp: computed.stats.maxHp,
      level: 1,
      xp: 0,
      xpNext: 65,
      gold: STARTING_GOLD,
      goldEarned: STARTING_GOLD,
      inBush: false,
      walkPhase: 0,
      hitFlash: 0,
      invulnTimer: 0,
      rootTimer: 0,
      slowTimer: 0,
      damageVignette: 0,
      attackCd: 0.16,
      attackSwingTimer: 0,
      attackCount: 0,
      autoTargetId: null,
      skillAnim: 'none',
      skillAnimTimer: 0,
      qCd: 0,
      rCd: 0,
      flashCd: 0,
      qBuffer: 0,
      rBuffer: 0,
      flashBuffer: 0,
      valiantAsTimer: 0,
      crescentGuardTimer: 0,
      pierceShotsLeft: 0,
      exorcismTimer: 0,
      exorcismTick: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      dashOnEnd: 'none',
      spellbladeReady: false,
      triforceReady: false,
      revivesUsed: 0,
      orbitAngle: 0,
      sunfireTimer: 0.4,
      meteorTimer: 2.5,
      recallTimer: 0,
      augments: [],
      items: [],
      buffs,
      stats: computed.stats,
      effects: computed.effects,
      reviveSources: computed.reviveSources
    };

    if (attract) {
      // Drop straight into the Minion Lane room so the title background looks immediately alive!
      const laneRoom = this.rooms.find((r) => r.type === 'lane') ?? this.rooms[0];
      this.enterRoom(laneRoom.id, null);
    } else {
      this.enterRoom(0, null);
    }
  }

  get currentRoom(): Room {
    return this.rooms[this.currentRoomId];
  }

  private recomputeStats(keepHpRatio = false): void {
    const p = this.player;
    const prevMax = p.stats.maxHp;
    const ratio = prevMax > 0 ? p.hp / prevMax : 1;
    const computed = computeStats(HEROES[p.heroId], p.level, p.augments, p.items, p.buffs);
    p.stats = computed.stats;
    p.effects = computed.effects;
    p.reviveSources = computed.reviveSources;
    p.r = Math.round(20 * p.stats.sizeMult);
    if (keepHpRatio) {
      p.hp = Math.min(p.stats.maxHp, Math.round(p.stats.maxHp * ratio));
    } else {
      const gained = Math.max(0, p.stats.maxHp - prevMax);
      p.hp = Math.min(p.stats.maxHp, p.hp + gained);
    }
  }

  enterRoom(roomId: number, enteredFrom: Dir | null): void {
    this.currentRoomId = roomId;
    const room = this.rooms[roomId];
    room.visited = true;
    room.discovered = true;
    for (const d of DIRS) {
      if (!room.doors[d]) continue;
      const nb = this.findNeighbor(room, d);
      if (nb) nb.discovered = true;
    }

    this.roomElapsed = 0;
    this.enemies = [];
    this.projectiles = [];
    this.coins = [];
    this.zones = [];
    this.traps = [];
    this.slashes = [];
    this.whips = [];
    this.rings = [];
    this.particles = [];
    this.floats = [];
    this.orbitHitCds.clear();
    this.doorCooldown = 0.45;
    this.player.recallTimer = 0;
    this.player.dashTimer = 0;

    // Position player right inside the door they entered through
    if (enteredFrom === 'n') {
      this.player.x = W / 2;
      this.player.y = INNER.top + 38;
    } else if (enteredFrom === 's') {
      this.player.x = W / 2;
      this.player.y = INNER.bottom - 38;
    } else if (enteredFrom === 'w') {
      this.player.x = INNER.left + 38;
      this.player.y = H / 2;
    } else if (enteredFrom === 'e') {
      this.player.x = INNER.right - 38;
      this.player.y = H / 2;
    } else if (room.type === 'start') {
      this.player.x = START_SPAWN.x;
      this.player.y = START_SPAWN.y;
    } else {
      this.player.x = W / 2;
      this.player.y = INNER.bottom - 60;
    }

    const info = ROOM_INFO[room.type];
    this.showBanner(info.title, 2.2);

    if (!room.cleared && ROOM_WAVES[room.type].length > 0) {
      this.roomLocked = true;
      this.pendingWaves = ROOM_WAVES[room.type].map((w) => ({
        delay: w.delay,
        camp: Boolean(w.camp),
        reinforce: w.reinforce,
        spawns: w.spawns,
        done: false
      }));
      if (!this.attract) {
        if (room.type === 'boss' || room.type === 'drake') sfx.roar();
        else sfx.door();
      }
    } else {
      this.roomLocked = false;
      this.pendingWaves = [];
    }
  }

  private findNeighbor(room: Room, dir: Dir): Room | undefined {
    const [dx, dy] = DIR_VEC[dir];
    return this.rooms.find((r) => r.gx === room.gx + dx && r.gy === room.gy + dy);
  }

  showBanner(text: BiText, duration = 2.0): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  // ===================== SHOP & RECALL =====================

  isInFountain(): boolean {
    return (
      this.currentRoom.type === 'start' &&
      Math.hypot(this.player.x - FOUNTAIN.x, this.player.y - FOUNTAIN.y) <= FOUNTAIN.r
    );
  }

  isNearShop(): boolean {
    return (
      this.currentRoom.type === 'start' &&
      (this.isInFountain() || Math.hypot(this.player.x - SHOPKEEPER.x, this.player.y - SHOPKEEPER.y) <= 135)
    );
  }

  toggleShopOrRecall(): void {
    if (this.attract) return;
    if (this.phase === 'shop') {
      this.phase = 'playing';
      return;
    }
    if (this.phase !== 'playing') return;

    if (this.currentRoom.type === 'start') {
      this.phase = 'shop';
      return;
    }
    if (this.roomLocked) {
      sfx.denied();
      this.addFloat(this.player.x, this.player.y - 28, 'CLEAR ROOM FIRST', '#FDA4AF', 13);
      return;
    }
    // Start a crisp 1.1s LoL Recall back to the Fountain + Shop!
    if (this.player.recallTimer <= 0) {
      this.player.recallTimer = 1.1;
      sfx.recall();
      this.addFloat(this.player.x, this.player.y - 34, 'RECALLING...', '#7CE8FF', 14);
    }
  }

  buyItem(itemId: string): boolean {
    const item = getItem(itemId);
    if (!item || !canAfford(item, this.player.items, this.player.gold)) {
      sfx.denied();
      return false;
    }
    const quote = quotePurchase(item, this.player.items);
    this.player.gold -= quote.cost;

    if (item.kind === 'consumable') {
      this.player.hp = Math.min(this.player.stats.maxHp, this.player.hp + 150);
      sfx.buy();
      this.addFloat(this.player.x, this.player.y - 28, '+150 HP', '#4ADE80', 15);
      return true;
    }

    // Consume recipe components in descending index order
    const sorted = [...quote.consume].sort((a, b) => b - a);
    for (const idx of sorted) {
      this.player.items.splice(idx, 1);
    }
    this.player.items.push(item.id);
    this.recomputeStats(false);
    sfx.buy();
    return true;
  }

  sellItem(slotIndex: number): boolean {
    if (slotIndex < 0 || slotIndex >= this.player.items.length) return false;
    const item = getItem(this.player.items[slotIndex]);
    if (!item) return false;
    this.player.items.splice(slotIndex, 1);
    this.player.gold += Math.round(item.cost * 0.7);
    this.recomputeStats(true);
    sfx.coin();
    return true;
  }

  // ===================== AUGMENT DRAFT =====================

  private openAugmentDraft(roomType: Room['type']): void {
    const tiers: Tier[] =
      roomType === 'drake'
        ? ['prismatic', 'prismatic', 'prismatic']
        : roomType === 'turret'
          ? ['gold', 'prismatic', 'prismatic']
          : this.roomsCleared <= 2
            ? ['silver', 'silver', 'gold']
            : ['gold', 'gold', 'prismatic'];

    const owned = new Set(this.player.augments.map((a) => a.id));
    this.draftChoices = rollAugments(this.rng, tiers, owned);
    this.rerollsLeft = 1;
    if (this.draftChoices.length > 0) {
      this.phase = 'augment';
    }
  }

  selectAugment(augmentId: string): boolean {
    if (this.phase !== 'augment') return false;
    const picked = this.draftChoices.find((a) => a.id === augmentId);
    if (!picked) return false;
    this.player.augments.push(picked);
    this.recomputeStats(false);
    // Small post-room recovery so aggressive routing feels rewarding
    this.player.hp = Math.min(this.player.stats.maxHp, this.player.hp + Math.round(this.player.stats.maxHp * 0.1));
    sfx.augment(picked.tier);
    this.draftChoices = [];
    this.phase = 'playing';
    return true;
  }

  rerollAugments(): boolean {
    if (this.phase !== 'augment' || this.rerollsLeft <= 0) return false;
    this.rerollsLeft -= 1;
    const tiers = this.draftChoices.map((a) => a.tier);
    const owned = new Set(this.player.augments.map((a) => a.id));
    const shown = new Set(this.draftChoices.map((a) => a.id));
    this.draftChoices = rollAugments(this.rng, tiers, owned, shown);
    sfx.dash();
    return true;
  }

  // ===================== SIMULATION TICK =====================

  update(dtRaw: number, rawInput: InputState): void {
    const dt = Math.min(0.05, Math.max(0, dtRaw));
    this.globalTime += dt;

    if (this.phase !== 'playing') {
      this.updateVfx(dt * 0.4);
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      this.screenShake = Math.max(0, this.screenShake - dt * 16);
      return;
    }

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.doorCooldown > 0) this.doorCooldown = Math.max(0, this.doorCooldown - dt);

    if (!this.attract) {
      this.elapsedSeconds += dt;
      if (this.elapsedSeconds >= TIME_LIMIT) {
        this.phase = 'defeat';
        sfx.defeat();
        return;
      }
    }

    const input = this.attract ? this.computeAttractInput(dt) : rawInput;
    this.roomElapsed += dt;

    this.processWaves();
    this.updatePlayer(dt, input);
    this.updateAugmentPassives(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateZones(dt);
    this.updateTraps(dt);
    this.updateCoins(dt);
    this.updateVfx(dt);
    this.checkRoomClear(dt);
    this.checkDoorTransition();

    if (this.attract && this.player.hp < this.player.stats.maxHp * 0.4) {
      this.player.hp = this.player.stats.maxHp;
    }
  }

  private computeAttractInput(dt: number): InputState {
    this.attractDecision -= dt;
    if (this.attractDecision <= 0) {
      this.attractDecision = 0.5;
      this.attractAngle += 0.9;
    }
    let dx = (W / 2 - this.player.x) * 0.004 + Math.cos(this.attractAngle) * 0.85;
    let dy = (H / 2 - this.player.y) * 0.004 + Math.sin(this.attractAngle) * 0.85;

    for (const p of this.projectiles) {
      if (p.fromPlayer) continue;
      const d = Math.hypot(this.player.x - p.x, this.player.y - p.y);
      if (d < 100 && d > 1) {
        dx += ((this.player.x - p.x) / d) * 2.5;
        dy += ((this.player.y - p.y) / d) * 2.5;
      }
    }
    for (const e of this.enemies) {
      const d = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      if (d < 95 && d > 1) {
        dx += ((this.player.x - e.x) / d) * 1.8;
        dy += ((this.player.y - e.y) / d) * 1.8;
      }
    }
    return {
      left: dx < -0.2,
      right: dx > 0.2,
      up: dy < -0.2,
      down: dy > 0.2,
      qPressed: this.enemies.length >= 2 && this.player.qCd <= 0,
      rPressed: this.enemies.length >= 4 && this.player.rCd <= 0,
      flashPressed: false
    };
  }

  private processWaves(): void {
    for (const w of this.pendingWaves) {
      if (w.done || this.roomElapsed < w.delay) continue;
      w.done = true;
      for (const sp of w.spawns) {
        const pos = sp.pos === 'far' ? this.pickFarSpawnPos() : sp.pos;
        this.spawnEnemy(sp.kind, pos.x, pos.y, w.camp);
      }
      // Later rooms escalate enemy pack size dynamically!
      if (w.reinforce && w.reinforce.length > 0 && this.roomsCleared >= 1) {
        const extraPacks = Math.min(2, Math.floor((this.roomsCleared + 1) / 2));
        for (let r = 0; r < extraPacks; r++) {
          for (const extraKind of w.reinforce) {
            const pos = this.pickFarSpawnPos();
            this.spawnEnemy(extraKind, pos.x, pos.y, false);
          }
        }
      }
    }
  }

  private pickFarSpawnPos(): { x: number; y: number } {
    for (let i = 0; i < 12; i++) {
      const edge = this.rng.int(0, 3);
      let x = W / 2;
      let y = H / 2;
      if (edge === 0) {
        x = this.rng.range(INNER.left + 40, INNER.right - 40);
        y = INNER.top + 32;
      } else if (edge === 1) {
        x = this.rng.range(INNER.left + 40, INNER.right - 40);
        y = INNER.bottom - 32;
      } else if (edge === 2) {
        x = INNER.left + 32;
        y = this.rng.range(INNER.top + 40, INNER.bottom - 40);
      } else {
        x = INNER.right - 32;
        y = this.rng.range(INNER.top + 40, INNER.bottom - 40);
      }
      if (Math.hypot(x - this.player.x, y - this.player.y) > 220) return { x, y };
    }
    return { x: W - this.player.x, y: H - this.player.y };
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number, asleep: boolean): void {
    const cfg = ENEMY_CFG[kind];
    const hpScale = cfg.scaling ? 1 + this.roomsCleared * 0.22 : 1 + this.roomsCleared * 0.08;
    const dmgScale = cfg.scaling ? 1 + this.roomsCleared * 0.18 : 1 + this.roomsCleared * 0.08;
    const speedScale = cfg.scaling ? 1 + this.roomsCleared * 0.075 : 1 + this.roomsCleared * 0.04;
    const rateScale = 1 + this.roomsCleared * 0.11;
    this.enemies.push({
      id: this.nextId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      facingLeft: x > this.player.x,
      r: cfg.r,
      hp: Math.round(cfg.hp * hpScale),
      maxHp: Math.round(cfg.hp * hpScale),
      dmg: Math.round(cfg.dmg * dmgScale),
      speed: Math.round(cfg.speed * speedScale),
      gold: cfg.gold,
      xp: cfg.xp,
      asleep,
      attackCd: this.rng.range(0.25, 0.7),
      attackAnimTimer: 0,
      lungeTimer: 0,
      lungeVx: 0,
      lungeVy: 0,
      rateScale,
      patternCd: kind === 'boss_void' ? 1.0 : this.rng.range(1.1, 1.8),
      patternIdx: 0,
      walkPhase: this.rng.range(0, Math.PI * 2),
      hitFlash: 0,
      stunTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnTick: 0,
      burnDps: 0,
      brands: 0,
      turretRamp: 0,
      turretLocked: false,
      bossPhase: 1,
      beamAngle: 0,
      beamTimer: 0
    });
    this.spawnParticles(x, y, cfg.color, kind === 'boss_void' ? 24 : 8, 120);
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;
    const hero = HEROES[p.heroId];

    p.hitFlash = Math.max(0, p.hitFlash - dt * 5);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.rootTimer = Math.max(0, p.rootTimer - dt);
    p.slowTimer = Math.max(0, p.slowTimer - dt);
    p.damageVignette = Math.max(0, p.damageVignette - dt * 2.4);
    p.attackSwingTimer = Math.max(0, p.attackSwingTimer - dt);
    p.skillAnimTimer = Math.max(0, p.skillAnimTimer - dt);
    if (p.skillAnimTimer <= 0) p.skillAnim = 'none';
    p.qCd = Math.max(0, p.qCd - dt);
    p.rCd = Math.max(0, p.rCd - dt);
    p.flashCd = Math.max(0, p.flashCd - dt);
    p.valiantAsTimer = Math.max(0, p.valiantAsTimer - dt);
    p.crescentGuardTimer = Math.max(0, p.crescentGuardTimer - dt);

    // Passive HP regen + rapid Fountain healing!
    const fountainHeal = this.isInFountain() ? 160 : 0;
    if (p.hp < p.stats.maxHp) {
      p.hp = Math.min(p.stats.maxHp, p.hp + (p.stats.regen + fountainHeal) * dt);
    }

    // Movement input
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const mag = Math.hypot(mx, my);
    if (mag > 0) {
      mx /= mag;
      my /= mag;
      p.moveAngle = Math.atan2(my, mx);
      if (Math.abs(mx) > 0.1) p.facingLeft = mx < 0;
      p.walkPhase += dt * 11;
      if (p.recallTimer > 0) {
        p.recallTimer = 0; // moving cancels Recall just like LoL!
      }
    }

    // Recall channel completion
    if (p.recallTimer > 0) {
      p.recallTimer -= dt;
      if (p.recallTimer <= 0) {
        this.enterRoom(0, null);
        this.phase = 'shop';
        return;
      }
    }

    // Responsive input buffering (0.18s window so skills never feel dropped!)
    p.qBuffer = input.qPressed ? 0.18 : Math.max(0, p.qBuffer - dt);
    p.rBuffer = input.rPressed ? 0.18 : Math.max(0, p.rBuffer - dt);
    p.flashBuffer = input.flashPressed ? 0.18 : Math.max(0, p.flashBuffer - dt);

    if (p.flashBuffer > 0 && p.flashCd <= 0) {
      p.flashBuffer = 0;
      this.castFlash(mx, my);
    }
    if (p.qBuffer > 0 && p.qCd <= 0) {
      p.qBuffer = 0;
      this.castQ(mx, my);
    }
    if (p.rBuffer > 0 && p.rCd <= 0) {
      p.rBuffer = 0;
      this.castR();
    }

    // Exorcism Field (Roak R ongoing aura)
    if (p.exorcismTimer > 0) {
      p.exorcismTimer -= dt;
      p.exorcismTick -= dt;
      if (p.exorcismTick <= 0) {
        p.exorcismTick = 0.45;
        const ultMult = p.effects.has('ult_hunter') ? 1.5 : 1;
        const tickDmg = Math.round((26 + p.stats.ap * 0.5 + p.stats.ad * 0.35) * ultMult);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= 190 + e.r) {
            e.slowTimer = Math.max(e.slowTimer, 0.7);
            this.damageEnemy(e, tickDmg, { isSkill: true, color: '#FF9A4D' });
          }
        }
      }
      if (p.exorcismTimer <= 0) {
        // Finale: detonate ALL Ember Brands across the room for double damage!
        const ultMult = p.effects.has('ult_hunter') ? 1.5 : 1;
        let pops = 0;
        for (const e of [...this.enemies]) {
          if (e.brands > 0) {
            pops += 1;
            const burst = Math.round((70 + p.stats.ap * 1.15 + p.stats.ad * 0.6) * e.brands * ultMult);
            e.brands = 0;
            this.rings.push({ x: e.x, y: e.y, r: 10, maxR: 88, color: '#FF9A4D', life: 0.32, maxLife: 0.32 });
            this.damageEnemy(e, burst, { isSkill: true, crit: true, color: '#FDE047' });
          }
        }
        if (pops > 0) {
          sfx.explosion();
          this.addFloat(p.x, p.y - 34, `PURGE ×${pops}!`, '#FDE047', 17);
        }
      }
    }

    // Dash vs standard walk (respects snare root & acid-pool slow)
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashVx;
      p.vy = p.dashVy;
      if (p.dashTimer <= 0 && p.dashOnEnd === 'varro_q') {
        p.dashOnEnd = 'none';
        this.onVarroChargeLand();
      }
    } else if (p.rootTimer > 0) {
      p.vx = 0;
      p.vy = 0;
    } else {
      const slowMult = p.slowTimer > 0 ? 0.62 : 1;
      p.vx = mx * p.stats.moveSpeed * slowMult;
      p.vy = my * p.stats.moveSpeed * slowMult;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    this.resolveArenaAndRocks(p, true);

    // LoL Brush check!
    p.inBush = this.currentRoom.obstacles.some(
      (o) => o.kind === 'bush' && Math.hypot(p.x - o.x, p.y - o.y) <= o.r + 4
    );

    // Brotato-style Automatic Targeting & 2x High-Tempo Auto-Attack!
    const target = this.findAutoTarget();
    p.autoTargetId = target ? target.id : null;
    if (target) {
      p.aimAngle = Math.atan2(target.y - p.y, target.x - p.x);
      if (mag === 0) p.facingLeft = target.x < p.x;
    } else if (mag > 0) {
      p.aimAngle = p.moveAngle;
    }

    p.attackCd -= dt;
    if (target && p.attackCd <= 0 && p.dashTimer <= 0) {
      const asMult = p.valiantAsTimer > 0 ? 1.6 : 1;
      const rate = Math.min(6.5, p.stats.attackSpeed * asMult);
      p.attackCd = 1 / Math.max(0.5, rate);
      this.performAutoAttack(hero.attackKind, target);
    }
  }

  private findAutoTarget(): EnemyEntity | null {
    const p = this.player;
    const range = p.stats.range;
    let best: EnemyEntity | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r;
      if (d > range) continue;
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private computeAutoHitDamage(extraMult = 1): { dmg: number; crit: boolean; trueBonus: number } {
    const p = this.player;
    const crit = this.rng.next() < p.stats.crit;
    let dmg = p.stats.ad * extraMult * (crit ? p.stats.critDmg : 1);

    if (p.spellbladeReady) {
      p.spellbladeReady = false;
      dmg += p.stats.ad * 0.85 + p.stats.ap * 0.45 + 30;
    }
    if (p.triforceReady) {
      p.triforceReady = false;
      dmg += HEROES[p.heroId].base.ad * 2.0;
    }

    let trueBonus = 0;
    if (p.effects.has('kraken') && p.attackCount % 3 === 0) {
      trueBonus = 60;
    }

    return { dmg: Math.round(dmg), crit, trueBonus };
  }

  private performAutoAttack(kind: 'melee' | 'ranged' | 'lash', target: EnemyEntity): void {
    const p = this.player;
    p.attackCount += 1;
    p.attackSwingTimer = 0.16;
    const angle = Math.atan2(target.y - p.y, target.x - p.x);
    p.aimAngle = angle;

    if (kind === 'melee') {
      // VARRO: Wide spear cleave! Every 3rd strike knocks up, deals 150% dmg & heals 3% max HP!
      const isThird = p.attackCount % 3 === 0;
      const reach = p.stats.range + (p.effects.has('multishot') ? 32 : 0);
      const halfArc = isThird ? 1.35 : p.effects.has('multishot') ? 1.45 : 1.1;
      const { dmg, crit, trueBonus } = this.computeAutoHitDamage(isThird ? 1.5 : 1);

      this.slashes.push({
        x: p.x,
        y: p.y,
        angle,
        arc: halfArc * 2,
        r: reach,
        color: isThird ? '#FACC15' : '#7CE8FF',
        life: 0.18,
        maxLife: 0.18
      });
      sfx.slash();

      let hitAny = false;
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        const diff = Math.abs(normAngle(Math.atan2(e.y - p.y, e.x - p.x) - angle));
        if (d <= reach + e.r && diff <= halfArc + 0.2) {
          hitAny = true;
          this.damageEnemy(e, dmg, { crit, trueBonus, isAuto: true, color: isThird ? '#FACC15' : '#7CE8FF' });
          if (isThird && !ENEMY_CFG[e.kind].heavy) {
            e.stunTimer = Math.max(e.stunTimer, 0.55);
          }
          if (p.effects.has('chain_arc') && p.attackCount % 4 === 0) {
            this.triggerChainArc(e);
          }
        }
      }
      if (isThird && hitAny) {
        const heal = Math.round(p.stats.maxHp * 0.03);
        p.hp = Math.min(p.stats.maxHp, p.hp + heal);
        this.addFloat(p.x, p.y - 26, `+${heal}`, '#4ADE80', 13);
      }
    } else if (kind === 'ranged') {
      // CHENLAN: Spirit arrows; every 4th shot splits into 3-arrow volley!
      const isFourth = p.attackCount % 4 === 0;
      const empowered = p.pierceShotsLeft > 0;
      if (empowered) p.pierceShotsLeft -= 1;

      const count = (isFourth ? 3 : 1) + (p.effects.has('multishot') ? 2 : 0);
      const { dmg, crit, trueBonus } = this.computeAutoHitDamage(empowered ? 1.4 : 1);
      sfx.arrow();

      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 0.15;
        const a = angle + offset;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          kind: 'arrow',
          x: p.x + Math.cos(a) * 18,
          y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 760,
          vy: Math.sin(a) * 760,
          r: empowered ? 7 : 5,
          dmg: dmg + (i === Math.floor(count / 2) ? trueBonus : 0),
          color: empowered ? '#FACC15' : '#7DE3FF',
          life: (p.stats.range * 1.45) / 760,
          pierce: empowered ? 4 : 0,
          crit,
          hitIds: new Set<number>(),
          trail: []
        });
      }
    } else {
      // ROAK: Mid-range burning chain lash applying Ember Brands (3 stacks = explosion!)
      const extraTargets = p.effects.has('multishot') ? 2 : 0;
      const candidates = this.enemies
        .filter((e) => Math.hypot(e.x - p.x, e.y - p.y) - e.r <= p.stats.range + 20)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
        .slice(0, 1 + extraTargets);

      const { dmg, crit, trueBonus } = this.computeAutoHitDamage(1);
      sfx.lash();

      for (const e of candidates) {
        this.whips.push({ x1: p.x, y1: p.y, x2: e.x, y2: e.y, color: '#FF9A4D', life: 0.16, maxLife: 0.16 });
        this.damageEnemy(e, dmg, { crit, trueBonus, isAuto: true, color: '#FF9A4D' });
        this.applyBrand(e, 1);
        if (p.effects.has('chain_arc') && p.attackCount % 4 === 0) {
          this.triggerChainArc(e);
        }
      }
    }
  }

  private applyBrand(e: EnemyEntity, stacks: number): void {
    if (!this.enemies.includes(e)) return;
    e.brands += stacks;
    if (e.brands >= 3) {
      e.brands = 0;
      const p = this.player;
      const boom = Math.round(58 + p.stats.ap * 0.95 + p.stats.ad * 0.5);
      sfx.explosion();
      this.rings.push({ x: e.x, y: e.y, r: 8, maxR: 82, color: '#FF9A4D', life: 0.28, maxLife: 0.28 });
      this.addFloat(e.x, e.y - e.r - 12, `BRAND ${boom}!`, '#FDE047', 15);
      for (const other of [...this.enemies]) {
        if (Math.hypot(other.x - e.x, other.y - e.y) <= 82 + other.r) {
          this.damageEnemy(other, boom, { isSkill: true, crit: true, color: '#FF9A4D' });
        }
      }
    }
  }

  private onSkillCastHooks(): void {
    const p = this.player;
    if (p.effects.has('spellblade')) p.spellbladeReady = true;
    if (p.effects.has('triforce')) p.triforceReady = true;
  }

  private castFlash(mx: number, my: number): void {
    const p = this.player;
    const baseCd = p.effects.has('phase_flash') ? 7 : 14;
    p.flashCd = hasteCooldown(baseCd, p.stats.abilityHaste * 0.5);
    p.skillAnim = 'flash';
    p.skillAnimTimer = 0.34;
    this.onSkillCastHooks();

    const dirX = mx !== 0 || my !== 0 ? mx : Math.cos(p.moveAngle);
    const dirY = mx !== 0 || my !== 0 ? my : Math.sin(p.moveAngle);
    const dist = 165;

    this.rings.push({ x: p.x, y: p.y, r: 6, maxR: 48, color: '#FACC15', life: 0.25, maxLife: 0.25 });
    p.x = clamp(p.x + dirX * dist, INNER.left + p.r, INNER.right - p.r);
    p.y = clamp(p.y + dirY * dist, INNER.top + p.r, INNER.bottom - p.r);
    this.resolveArenaAndRocks(p, true);
    p.invulnTimer = Math.max(p.invulnTimer, 0.35);

    this.rings.push({ x: p.x, y: p.y, r: 6, maxR: 60, color: '#FDE047', life: 0.28, maxLife: 0.28 });
    this.spawnParticles(p.x, p.y, '#FDE047', 16, 170);
    sfx.flash();

    if (p.effects.has('phase_flash')) {
      const boom = Math.round(55 + p.stats.ad * 0.9 + p.stats.ap * 0.8);
      this.rings.push({ x: p.x, y: p.y, r: 10, maxR: 120, color: '#38BDF8', life: 0.34, maxLife: 0.34 });
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 120 + e.r) {
          this.damageEnemy(e, boom, { isSkill: true, color: '#7CE8FF' });
        }
      }
    }
  }

  private castQ(mx: number, my: number): void {
    const p = this.player;
    const hero = HEROES[p.heroId];
    p.qCd = hasteCooldown(hero.q.cooldown, p.stats.abilityHaste);
    p.skillAnim = 'q';
    p.skillAnimTimer = 0.48;
    this.onSkillCastHooks();

    if (p.heroId === 'lancer') {
      // VARRO Q: Valiant Charge toward nearest enemy (or facing direction)
      let target: EnemyEntity | null = null;
      let best = 380;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < best) {
          best = d;
          target = e;
        }
      }
      const angle = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.moveAngle;
      const dashDist = target ? Math.min(260, Math.max(70, best - target.r)) : 200;
      p.dashTimer = 0.2;
      p.dashVx = (Math.cos(angle) * dashDist) / 0.2;
      p.dashVy = (Math.sin(angle) * dashDist) / 0.2;
      p.dashOnEnd = 'varro_q';
      p.invulnTimer = Math.max(p.invulnTimer, 0.24);
      p.valiantAsTimer = 3.0;
      sfx.dash();
      this.addFloat(p.x, p.y - 28, 'CHARGE!', '#7CE8FF', 15);
    } else if (p.heroId === 'archer') {
      // CHENLAN Q: Spirit Step tumble + 3 piercing +40% arrows
      const dirX = mx !== 0 || my !== 0 ? mx : Math.cos(p.moveAngle);
      const dirY = mx !== 0 || my !== 0 ? my : Math.sin(p.moveAngle);
      p.dashTimer = 0.16;
      p.dashVx = dirX * 760;
      p.dashVy = dirY * 760;
      p.dashOnEnd = 'none';
      p.invulnTimer = Math.max(p.invulnTimer, 0.24);
      p.pierceShotsLeft = 3;
      sfx.dash();
      this.spawnParticles(p.x, p.y, '#7DE3FF', 14, 150);
      this.addFloat(p.x, p.y - 28, 'PIERCE ×3!', '#FDE047', 14);
    } else {
      // ROAK Q: Soul Hook cone pull + slow + brand
      const angle = this.enemies.length > 0 ? p.aimAngle : p.moveAngle;
      const reach = 275;
      const halfCone = 0.65;
      const dmg = Math.round(45 + p.stats.ap * 0.8 + p.stats.ad * 0.5);
      sfx.skill();
      this.slashes.push({ x: p.x, y: p.y, angle, arc: halfCone * 2, r: reach, color: '#FF9A4D', life: 0.22, maxLife: 0.22 });

      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        const diff = Math.abs(normAngle(Math.atan2(e.y - p.y, e.x - p.x) - angle));
        if (d <= reach + e.r && diff <= halfCone + 0.15) {
          this.whips.push({ x1: p.x, y1: p.y, x2: e.x, y2: e.y, color: '#FF9A4D', life: 0.22, maxLife: 0.22 });
          e.slowTimer = Math.max(e.slowTimer, 2.0);
          if (!ENEMY_CFG[e.kind].heavy && d > 68) {
            const pull = Math.min(95, d - 60);
            e.x -= ((e.x - p.x) / d) * pull;
            e.y -= ((e.y - p.y) / d) * pull;
          }
          this.damageEnemy(e, dmg, { isSkill: true, color: '#FF9A4D' });
          this.applyBrand(e, 1);
        }
      }
    }
  }

  private onVarroChargeLand(): void {
    const p = this.player;
    const radius = 115;
    const dmg = Math.round(52 + p.stats.ad * 1.15);
    this.rings.push({ x: p.x, y: p.y, r: 12, maxR: radius, color: '#6EA8FF', life: 0.3, maxLife: 0.3 });
    this.screenShake = Math.max(this.screenShake, 7);
    sfx.explosion();

    for (const e of [...this.enemies]) {
      if (Math.hypot(e.x - p.x, e.y - p.y) <= radius + e.r) {
        if (!ENEMY_CFG[e.kind].heavy) e.stunTimer = Math.max(e.stunTimer, 0.8);
        this.damageEnemy(e, dmg, { isSkill: true, crit: true, color: '#7CE8FF' });
      }
    }
  }

  private castR(): void {
    const p = this.player;
    const hero = HEROES[p.heroId];
    const ultCdScale = p.effects.has('ult_hunter') ? 0.5 : 1;
    const ultDmgMult = p.effects.has('ult_hunter') ? 1.5 : 1;
    p.rCd = hasteCooldown(hero.r.cooldown * ultCdScale, p.stats.abilityHaste);
    p.skillAnim = 'r';
    p.skillAnimTimer = 0.72;
    this.onSkillCastHooks();
    sfx.ult();
    this.screenShake = Math.max(this.screenShake, 11);

    if (p.heroId === 'lancer') {
      // VARRO R: Crescent Guard 360° sweep + 12% current HP + knockback + 4s 40% DR!
      const radius = 210;
      p.crescentGuardTimer = 4.0;
      this.rings.push({ x: p.x, y: p.y, r: 18, maxR: radius, color: '#FACC15', life: 0.45, maxLife: 0.45 });
      this.slashes.push({ x: p.x, y: p.y, angle: 0, arc: Math.PI * 2, r: radius, color: '#7CE8FF', life: 0.34, maxLife: 0.34 });
      this.addFloat(p.x, p.y - 36, 'CRESCENT GUARD!', '#FACC15', 18);

      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= radius + e.r) {
          const pctHp = Math.min(380, e.hp * 0.12);
          const dmg = Math.round((115 + p.stats.ad * 1.45 + pctHp) * ultDmgMult);
          this.damageEnemy(e, dmg, { isSkill: true, crit: true, color: '#FACC15' });
          if (!ENEMY_CFG[e.kind].heavy && d > 1) {
            e.x += ((e.x - p.x) / d) * 115;
            e.y += ((e.y - p.y) / d) * 115;
            e.stunTimer = Math.max(e.stunTimer, 0.5);
          }
        }
      }
      // Clear enemy shots in crescent radius
      this.projectiles = this.projectiles.filter(
        (proj) => proj.fromPlayer || Math.hypot(proj.x - p.x, proj.y - p.y) > radius
      );
    } else if (p.heroId === 'archer') {
      // CHENLAN R: Thousand-Arrow Rain on densest enemy cluster
      let cx = p.x + Math.cos(p.aimAngle) * 160;
      let cy = p.y + Math.sin(p.aimAngle) * 160;
      if (this.enemies.length > 0) {
        let bestCount = -1;
        for (const e of this.enemies) {
          const c = this.enemies.filter((o) => Math.hypot(o.x - e.x, o.y - e.y) <= 155).length;
          if (c > bestCount) {
            bestCount = c;
            cx = e.x;
            cy = e.y;
          }
        }
      }
      const perTick = Math.round((44 + p.stats.ad * 0.72 + p.stats.ap * 0.5) * ultDmgMult);
      this.zones.push({
        id: this.nextId++,
        kind: 'arrow_rain',
        fromPlayer: true,
        x: clamp(cx, INNER.left + 80, INNER.right - 80),
        y: clamp(cy, INNER.top + 80, INNER.bottom - 80),
        r: 155,
        timer: 0.25,
        maxTimer: 0.25,
        ticksLeft: 6,
        dmg: perTick,
        color: '#7DE3FF'
      });
      this.addFloat(p.x, p.y - 36, 'ARROW RAIN!', '#7DE3FF', 18);
    } else {
      // ROAK R: Exorcism Field (4s burn + slow + finale detonation)
      p.exorcismTimer = 4.0;
      p.exorcismTick = 0.05;
      this.rings.push({ x: p.x, y: p.y, r: 16, maxR: 190, color: '#FF9A4D', life: 0.42, maxLife: 0.42 });
      this.addFloat(p.x, p.y - 36, 'EXORCISM FIELD!', '#FF9A4D', 18);
    }
  }

  private updateAugmentPassives(dt: number): void {
    const p = this.player;

    // Orbiting Wisps
    if (p.effects.has('orbit_orbs')) {
      p.orbitAngle += dt * 3.6;
      for (const [id, cd] of this.orbitHitCds) {
        if (cd - dt <= 0) this.orbitHitCds.delete(id);
        else this.orbitHitCds.set(id, cd - dt);
      }
      for (let i = 0; i < 2; i++) {
        const a = p.orbitAngle + i * Math.PI;
        const ox = p.x + Math.cos(a) * 68;
        const oy = p.y + Math.sin(a) * 68;
        for (const e of [...this.enemies]) {
          if (!this.orbitHitCds.has(e.id) && Math.hypot(e.x - ox, e.y - oy) <= e.r + 14) {
            this.orbitHitCds.set(e.id, 0.35);
            this.damageEnemy(e, Math.round(28 + p.stats.ap * 0.55), { isSkill: true, color: '#7CE8FF' });
          }
        }
      }
    }

    // Sunflare Mantle periodic burn aura
    if (p.effects.has('sunfire')) {
      p.sunfireTimer -= dt;
      if (p.sunfireTimer <= 0) {
        p.sunfireTimer = 0.5;
        const tick = Math.round(16 + p.stats.maxHp * 0.025);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= 135 + e.r) {
            this.damageEnemy(e, tick, { isSkill: true, color: '#F97316', silentText: true });
          }
        }
      }
    }

    // Starfall Meteor every 3s
    if (p.effects.has('meteor') && this.enemies.length > 0) {
      p.meteorTimer -= dt;
      if (p.meteorTimer <= 0) {
        p.meteorTimer = 3.0;
        const tgt = this.rng.pick(this.enemies);
        this.zones.push({
          id: this.nextId++,
          kind: 'meteor',
          fromPlayer: true,
          x: tgt.x,
          y: tgt.y,
          r: 82,
          timer: 0.45,
          maxTimer: 0.45,
          dmg: Math.round(95 + p.stats.ap * 1.1 + p.stats.ad * 0.8),
          color: '#A855F7'
        });
      }
    }
  }

  private triggerChainArc(origin: EnemyEntity): void {
    const visited = new Set<number>([origin.id]);
    let cx = origin.x;
    let cy = origin.y;
    const dmg = Math.round(24 + this.player.stats.ad * 0.55 + this.player.stats.ap * 0.5);

    for (let j = 0; j < 3; j++) {
      let next: EnemyEntity | null = null;
      let best = 195;
      for (const e of this.enemies) {
        if (visited.has(e.id)) continue;
        const d = Math.hypot(e.x - cx, e.y - cy);
        if (d < best) {
          best = d;
          next = e;
        }
      }
      if (!next) break;
      visited.add(next.id);
      this.whips.push({ x1: cx, y1: cy, x2: next.x, y2: next.y, color: '#7CE8FF', life: 0.16, maxLife: 0.16 });
      cx = next.x;
      cy = next.y;
      this.damageEnemy(next, dmg, { isSkill: true, color: '#7CE8FF', silentText: true });
    }
  }

  // ===================== ENEMIES & BOSS AI =====================

  private updateEnemies(dt: number): void {
    const p = this.player;

    for (const e of [...this.enemies]) {
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);

      // Burn DoT tick (Red Buff / Searing Brand)
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.5;
          this.damageEnemy(e, Math.round(e.burnDps * 0.5), { color: '#F97316', silentText: true });
          if (!this.enemies.includes(e)) continue;
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const angle = Math.atan2(dy, dx);

      // Camp monsters wake when player approaches (or when damaged)
      if (e.asleep) {
        if (dist < 220 && !p.inBush) {
          for (const mate of this.enemies) mate.asleep = false;
        } else {
          continue;
        }
      }

      const speedMult = e.slowTimer > 0 ? 0.55 : 1;
      // LoL Brush stealth: distant non-boss enemies hesitate if hero hides in bush
      const playerHidden = p.inBush && dist > 115 && e.kind !== 'boss_void' && e.kind !== 'drake';

      if (e.kind === 'turret') {
        this.updateTurret(e, dt, dist, angle);
      } else if (e.kind === 'drake') {
        this.updateDrake(e, dt * speedMult, dx, dy, dist, angle);
      } else if (e.kind === 'boss_void') {
        this.updateVoidBoss(e, dt * speedMult, angle);
      } else if (!playerHidden) {
        this.updateStandardEnemy(e, dt * speedMult, dx, dy, dist, angle);
      }

      if (e.speed > 0) {
        e.facingLeft = dx < 0;
        e.walkPhase += dt * 9;
        this.resolveArenaAndRocks(e, false);
      }
    }
  }

  private updateStandardEnemy(
    e: EnemyEntity,
    dt: number,
    dx: number,
    dy: number,
    dist: number,
    angle: number
  ): void {
    const ranged = e.kind === 'minion_caster' || e.kind === 'minion_siege';
    const desiredDist = e.kind === 'minion_siege' ? 240 : e.kind === 'minion_caster' ? 195 : 0;

    // Active Dash / Leap Lunge (Raptors & Murkwolves!)
    if (e.lungeTimer > 0) {
      e.lungeTimer -= dt;
      e.x += e.lungeVx * dt;
      e.y += e.lungeVy * dt;
      if (dist <= e.r + this.player.r + 8 && e.attackCd <= 0) {
        e.attackCd = 0.48 / e.rateScale;
        e.attackAnimTimer = 0.35;
        this.hurtPlayer(Math.round(e.dmg * 1.15), e);
      }
      return;
    }

    if (!ranged || dist > desiredDist) {
      e.x += (dx / dist) * e.speed * dt;
      e.y += (dy / dist) * e.speed * dt;
    }

    e.attackCd -= dt;
    if (ranged) {
      if (e.attackCd <= 0 && dist <= desiredDist + 165) {
        // 2x Faster Minion & Siege Cannon attack rate!
        e.attackCd = (e.kind === 'minion_siege' ? 1.05 : 0.85) / e.rateScale;
        e.attackAnimTimer = 0.35;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: false,
          kind: e.kind === 'minion_siege' ? 'siege_shell' : 'minion_orb',
          x: e.x,
          y: e.y,
          vx: Math.cos(angle) * (e.kind === 'minion_siege' ? 350 : 300),
          vy: Math.sin(angle) * (e.kind === 'minion_siege' ? 350 : 300),
          r: e.kind === 'minion_siege' ? 9 : 6,
          dmg: e.dmg,
          color: e.kind === 'minion_siege' ? '#F59E0B' : '#C084FC',
          life: 2.4,
          pierce: 0,
          crit: false,
          hitIds: new Set<number>(),
          trail: []
        });
      }
      // Caster minions & Siege Cannons also periodically drop toxic/lava pools under hero!
      e.patternCd -= dt;
      if (e.patternCd <= 0 && dist < 340 && this.traps.length < 7) {
        e.patternCd = (e.kind === 'minion_siege' ? 3.2 : 4.4) / e.rateScale;
        this.spawnGroundTrap(
          e.kind === 'minion_siege' ? 'lava_pool' : 'acid_pool',
          clamp(this.player.x + this.rng.range(-45, 45), INNER.left + 60, INNER.right - 60),
          clamp(this.player.y + this.rng.range(-45, 45), INNER.top + 60, INNER.bottom - 60),
          e.kind === 'minion_siege' ? 62 : 52,
          4.2,
          Math.round(e.dmg * 0.48)
        );
      }
    } else {
      // Rich Jungle Monster Special Abilities & Traps!
      e.patternCd -= dt;
      if (e.patternCd <= 0) {
        if (e.kind === 'raptor' && dist < 290 && dist > 65) {
          e.lungeTimer = 0.28;
          e.lungeVx = Math.cos(angle) * 470;
          e.lungeVy = Math.sin(angle) * 470;
          e.patternCd = 2.1 / e.rateScale;
          this.rings.push({ x: e.x, y: e.y, r: 6, maxR: 38, color: '#F97316', life: 0.2, maxLife: 0.2 });
        } else if (e.kind === 'wolf' && dist < 310) {
          // Murkwolf alternates Shadow-Pounce & armed Shadow Snare Trap!
          const pat = e.patternIdx % 2;
          e.patternIdx += 1;
          if (pat === 0 && dist > 65) {
            e.lungeTimer = 0.3;
            e.lungeVx = Math.cos(angle) * 510;
            e.lungeVy = Math.sin(angle) * 510;
            e.patternCd = 2.1 / e.rateScale;
            this.rings.push({ x: e.x, y: e.y, r: 6, maxR: 42, color: '#818CF8', life: 0.22, maxLife: 0.22 });
          } else if (this.traps.length < 7) {
            e.patternCd = 2.6 / e.rateScale;
            this.spawnGroundTrap(
              'snare_trap',
              clamp(this.player.x + this.rng.range(-70, 70), INNER.left + 60, INNER.right - 60),
              clamp(this.player.y + this.rng.range(-70, 70), INNER.top + 60, INNER.bottom - 60),
              34,
              7.0,
              Math.round(e.dmg * 1.35)
            );
          } else {
            e.patternCd = 1.4;
          }
        } else if (e.kind === 'krug' && dist < 250) {
          // Ancient Stoneshell Cho'Gath-style Erupting Ground Spikes!
          e.patternCd = 2.4 / e.rateScale;
          this.zones.push({
            id: this.nextId++,
            kind: 'rupture_spikes',
            fromPlayer: false,
            x: clamp(this.player.x, INNER.left + 60, INNER.right - 60),
            y: clamp(this.player.y, INNER.top + 60, INNER.bottom - 60),
            r: 68,
            timer: 0.72,
            maxTimer: 0.72,
            dmg: Math.round(e.dmg * 1.25),
            color: '#F59E0B'
          });
        } else if (e.kind === 'red_brute') {
          // Red Buff: Lava Pool + Rift Fire Line + Erupting Cinder Spikes!
          const pat = e.patternIdx % 3;
          e.patternIdx += 1;
          e.patternCd = 1.75 / e.rateScale;
          if (pat === 0) {
            // Bubbling Lava Pool under hero + 3 thorns
            this.spawnGroundTrap(
              'lava_pool',
              clamp(this.player.x, INNER.left + 70, INNER.right - 70),
              clamp(this.player.y, INNER.top + 70, INNER.bottom - 70),
              72,
              4.6,
              Math.round(e.dmg * 0.45)
            );
            for (let i = -1; i <= 1; i++) {
              const a = angle + i * 0.34;
              this.projectiles.push({
                id: this.nextId++,
                fromPlayer: false,
                kind: 'fireball',
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 310,
                vy: Math.sin(a) * 310,
                r: 8,
                dmg: Math.round(e.dmg * 0.85),
                color: '#F97316',
                life: 2.2,
                pierce: 0,
                crit: false,
                hitIds: new Set<number>(),
                trail: []
              });
            }
          } else if (pat === 1) {
            this.zones.push({
              id: this.nextId++,
              kind: 'rift_line',
              fromPlayer: false,
              x: e.x,
              y: e.y,
              r: 34,
              angle,
              length: 310,
              width: 54,
              timer: 0.72,
              maxTimer: 0.72,
              dmg: Math.round(e.dmg * 1.35),
              color: '#F97316'
            });
          } else {
            this.zones.push({
              id: this.nextId++,
              kind: 'rupture_spikes',
              fromPlayer: false,
              x: clamp(this.player.x, INNER.left + 60, INNER.right - 60),
              y: clamp(this.player.y, INNER.top + 60, INNER.bottom - 60),
              r: 76,
              timer: 0.72,
              maxTimer: 0.72,
              dmg: Math.round(e.dmg * 1.3),
              color: '#EF4444'
            });
          }
        } else if (e.kind === 'blue_sentinel') {
          // Blue Buff: Erupting Arcane Crystal Spikes + Toxic/Arcane Pool + Crystal Ring!
          const pat = e.patternIdx % 3;
          e.patternIdx += 1;
          e.patternCd = 1.75 / e.rateScale;
          if (pat === 0) {
            this.zones.push({
              id: this.nextId++,
              kind: 'rupture_spikes',
              fromPlayer: false,
              x: clamp(this.player.x, INNER.left + 60, INNER.right - 60),
              y: clamp(this.player.y, INNER.top + 60, INNER.bottom - 60),
              r: 82,
              timer: 0.72,
              maxTimer: 0.72,
              dmg: Math.round(e.dmg * 1.3),
              color: '#38BDF8'
            });
          } else if (pat === 1) {
            this.spawnGroundTrap(
              'acid_pool',
              clamp(this.player.x, INNER.left + 70, INNER.right - 70),
              clamp(this.player.y, INNER.top + 70, INNER.bottom - 70),
              72,
              4.4,
              Math.round(e.dmg * 0.45)
            );
          } else {
            for (let i = 0; i < 6; i++) {
              const a = angle + (i * Math.PI * 2) / 6;
              this.projectiles.push({
                id: this.nextId++,
                fromPlayer: false,
                kind: 'fireball',
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 290,
                vy: Math.sin(a) * 290,
                r: 8,
                dmg: Math.round(e.dmg * 0.85),
                color: '#38BDF8',
                life: 2.2,
                pierce: 0,
                crit: false,
                hitIds: new Set<number>(),
                trail: []
              });
            }
          }
        } else {
          e.patternCd = 1.5;
        }
      }

      if (dist <= e.r + this.player.r + 6 && e.attackCd <= 0) {
        // 2x Faster Melee Enemy Attack Speed!
        e.attackCd = 0.48 / e.rateScale;
        e.attackAnimTimer = 0.35;
        this.hurtPlayer(e.dmg, e);
      }
    }
  }

  private updateTurret(e: EnemyEntity, dt: number, dist: number, angle: number): void {
    const turretRange = 285;
    if (dist <= turretRange && !this.player.inBush) {
      e.turretLocked = true;
      e.attackCd -= dt;
      if (e.attackCd <= 0) {
        e.attackCd = 0.78;
        e.turretRamp = Math.min(3, e.turretRamp + 1);
        const shotDmg = Math.round(e.dmg * (1 + (e.turretRamp - 1) * 0.28));
        sfx.turret();
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: false,
          kind: 'turret_shot',
          x: e.x,
          y: e.y - 26,
          vx: Math.cos(angle) * 470,
          vy: Math.sin(angle) * 470,
          r: 10,
          dmg: shotDmg,
          color: '#E879F9',
          life: 1.5,
          pierce: 0,
          crit: false,
          hitIds: new Set<number>(),
          trail: []
        });
      }
    } else {
      e.turretLocked = false;
      e.turretRamp = 0;
      e.attackCd = Math.min(e.attackCd, 0.65);
    }
  }

  private updateDrake(e: EnemyEntity, dt: number, dx: number, dy: number, dist: number, angle: number): void {
    if (dist > 145) {
      e.x += (dx / dist) * e.speed * 0.6 * dt;
      e.y += (dy / dist) * e.speed * 0.6 * dt;
    }
    e.patternCd -= dt;
    if (e.patternCd <= 0) {
      const pat = e.patternIdx % 3;
      e.patternIdx += 1;
      if (pat === 0) {
        // 7-fireball scorching sweep fan (faster!)
        for (let i = -3; i <= 3; i++) {
          const a = angle + i * 0.16;
          this.projectiles.push({
            id: this.nextId++,
            fromPlayer: false,
            kind: 'fireball',
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 365,
            vy: Math.sin(a) * 365,
            r: 9,
            dmg: e.dmg,
            color: '#F97316',
            life: 2.2,
            pierce: 0,
            crit: false,
            hitIds: new Set<number>(),
            trail: []
          });
        }
        e.patternCd = 1.15;
      } else if (pat === 1) {
        // 3 Erupting Volcanic Spikes + Bubbling Lava Pool!
        this.spawnGroundTrap(
          'lava_pool',
          clamp(this.player.x, INNER.left + 70, INNER.right - 70),
          clamp(this.player.y, INNER.top + 70, INNER.bottom - 70),
          78,
          4.5,
          Math.round(e.dmg * 0.42)
        );
        for (let i = 0; i < 2; i++) {
          this.zones.push({
            id: this.nextId++,
            kind: 'rupture_spikes',
            fromPlayer: false,
            x: clamp(this.player.x + (i === 0 ? 0 : this.rng.range(-110, 110)), INNER.left + 60, INNER.right - 60),
            y: clamp(this.player.y + (i === 0 ? 0 : this.rng.range(-95, 95)), INNER.top + 60, INNER.bottom - 60),
            r: 68,
            timer: 0.72,
            maxTimer: 0.72,
            dmg: Math.round(e.dmg * 1.15),
            color: '#F97316'
          });
        }
        e.patternCd = 1.25;
      } else {
        // Scorching Flame Rift Line!
        this.zones.push({
          id: this.nextId++,
          kind: 'rift_line',
          fromPlayer: false,
          x: e.x,
          y: e.y,
          r: 36,
          angle,
          length: 420,
          width: 62,
          timer: 0.68,
          maxTimer: 0.68,
          dmg: Math.round(e.dmg * 1.25),
          color: '#F97316'
        });
        e.patternCd = 1.3;
      }
    }
    if (dist <= e.r + this.player.r && e.attackCd <= 0) {
      e.attackCd = 0.6;
      this.hurtPlayer(e.dmg, e);
    }
    e.attackCd -= dt;
  }

  private updateVoidBoss(boss: EnemyEntity, dt: number, angle: number): void {
    // Phase II at 50% HP!
    if (boss.bossPhase === 1 && boss.hp <= boss.maxHp * 0.5) {
      boss.bossPhase = 2;
      boss.patternCd = 0.7;
      this.hitstop = 0.16;
      this.screenShake = 18;
      sfx.roar();
      this.rings.push({ x: boss.x, y: boss.y, r: 24, maxR: 420, color: '#A855F7', life: 0.65, maxLife: 0.65 });
      this.showBanner({ en: 'VOID LEVIATHAN — PHASE II ENRAGE!', zh: '虚空巨兽 · 二阶段狂暴！' }, 2.2);
      // Immediate Phase II Void Grub & Rupture Spike shockwave!
      this.spawnEnemy('void_mite', boss.x - 135, boss.y + 65, false);
      this.spawnEnemy('void_mite', boss.x + 135, boss.y + 65, false);
      this.spawnEnemy('void_mite', boss.x, boss.y + 125, false);
    }

    // Phase II Sweeping Void Gaze Beam
    if (boss.beamTimer > 0) {
      boss.beamTimer -= dt;
      boss.beamAngle += dt * 1.08;
      const len = 740;
      const x2 = boss.x + Math.cos(boss.beamAngle) * len;
      const y2 = boss.y + Math.sin(boss.beamAngle) * len;
      if (pointSegDist(this.player.x, this.player.y, boss.x, boss.y, x2, y2) < this.player.r + 14) {
        this.hurtPlayer(Math.round(boss.dmg * 1.08), boss);
      }
      return;
    }

    boss.patternCd -= dt;
    if (boss.patternCd <= 0) {
      const pat = boss.patternIdx % (boss.bossPhase === 2 ? 4 : 3);
      boss.patternIdx += 1;

      if (pat === 0) {
        // High-speed Double-Wave Acid Spit Fan + Shadow Snare Trap!
        const n = boss.bossPhase === 2 ? 13 : 9;
        for (let i = 0; i < n; i++) {
          const a = angle + (i - (n - 1) / 2) * 0.135;
          this.projectiles.push({
            id: this.nextId++,
            fromPlayer: false,
            kind: 'acid',
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * 390,
            vy: Math.sin(a) * 390,
            r: 10,
            dmg: boss.dmg,
            color: '#A855F7',
            life: 2.6,
            pierce: 0,
            crit: false,
            hitIds: new Set<number>(),
            trail: []
          });
        }
        if (this.traps.length < 8) {
          this.spawnGroundTrap(
            'snare_trap',
            clamp(this.player.x + this.rng.range(-90, 90), INNER.left + 70, INNER.right - 70),
            clamp(this.player.y + this.rng.range(-80, 80), INNER.top + 70, INNER.bottom - 70),
            38,
            7.5,
            Math.round(boss.dmg * 1.15)
          );
        }
        boss.patternCd = boss.bossPhase === 2 ? 0.78 : 1.05;
      } else if (pat === 1) {
        // Cho'Gath Q-style Erupting Void Crystal Spikes + 2 Bubbling Acid Pools!
        const pools = boss.bossPhase === 2 ? 2 : 1;
        for (let pIdx = 0; pIdx < pools; pIdx++) {
          this.spawnGroundTrap(
            'acid_pool',
            clamp(this.player.x + (pIdx === 0 ? 0 : this.rng.range(-120, 120)), INNER.left + 75, INNER.right - 75),
            clamp(this.player.y + (pIdx === 0 ? 0 : this.rng.range(-100, 100)), INNER.top + 75, INNER.bottom - 75),
            88,
            5.5,
            Math.round(boss.dmg * 0.48)
          );
        }
        const spikes = boss.bossPhase === 2 ? 5 : 4;
        for (let i = 0; i < spikes; i++) {
          const ang = (i * Math.PI * 2) / Math.max(1, spikes - 1);
          const ox = i === 0 ? 0 : Math.cos(ang) * 115;
          const oy = i === 0 ? 0 : Math.sin(ang) * 95;
          this.zones.push({
            id: this.nextId++,
            kind: 'rupture_spikes',
            fromPlayer: false,
            x: clamp(this.player.x + ox, INNER.left + 60, INNER.right - 60),
            y: clamp(this.player.y + oy, INNER.top + 60, INNER.bottom - 60),
            r: 72,
            timer: 0.7,
            maxTimer: 0.7,
            dmg: Math.round(boss.dmg * 1.32),
            color: '#C084FC'
          });
        }
        boss.patternCd = boss.bossPhase === 2 ? 0.92 : 1.18;
      } else if (pat === 2) {
        // 3-Way Void Rift Fissure Fan + Void Grub Summon!
        const mites = this.enemies.filter((e) => e.kind === 'void_mite').length;
        if (mites < 5) {
          this.spawnEnemy('void_mite', boss.x - 125, boss.y + 70, false);
          this.spawnEnemy('void_mite', boss.x + 125, boss.y + 70, false);
        }
        const offsets = boss.bossPhase === 2 ? [-0.46, 0, 0.46] : [-0.36, 0.36];
        for (const offset of offsets) {
          this.zones.push({
            id: this.nextId++,
            kind: 'rift_line',
            fromPlayer: false,
            x: boss.x,
            y: boss.y,
            r: 38,
            angle: angle + offset,
            length: 520,
            width: 62,
            timer: 0.68,
            maxTimer: 0.68,
            dmg: Math.round(boss.dmg * 1.28),
            color: '#C084FC'
          });
        }
        boss.patternCd = boss.bossPhase === 2 ? 0.92 : 1.2;
      } else {
        // Phase II Sweeping Void Gaze Beam!
        boss.beamAngle = angle - 1.05;
        boss.beamTimer = 2.15;
        boss.patternCd = 0.85;
        this.addFloat(boss.x, boss.y - 76, 'VOID GAZE!', '#E879F9', 18);
      }
    }
  }

  // ===================== DAMAGE, KILLS, XP, COINS =====================

  private damageEnemy(
    e: EnemyEntity,
    raw: number,
    opts: { isAuto?: boolean; isSkill?: boolean; crit?: boolean; trueBonus?: number; color?: string; silentText?: boolean } = {}
  ): void {
    if (!this.enemies.includes(e)) return;
    if (e.asleep) {
      for (const mate of this.enemies) mate.asleep = false;
    }

    const p = this.player;
    let mult = 1 + p.stats.dmgAmp;
    if (p.effects.has('execute_bonus') && e.hp / e.maxHp < 0.4) {
      mult *= 1.25;
    }

    const total = Math.max(1, Math.round(raw * mult + (opts.trueBonus ?? 0)));
    e.hp -= total;
    e.hitFlash = 1;
    this.damageDealt += total;
    sfx.hit(Boolean(opts.crit));

    // Tactile combat feel: crisp micro-knockback + subtle micro-shake on crits!
    if (!ENEMY_CFG[e.kind].heavy && (opts.isAuto || opts.isSkill)) {
      const kdx = e.x - p.x;
      const kdy = e.y - p.y;
      const kd = Math.max(1, Math.hypot(kdx, kdy));
      const push = opts.crit ? 12 : opts.isSkill ? 14 : 6;
      e.x += (kdx / kd) * push;
      e.y += (kdy / kd) * push;
    }
    if (opts.crit && !opts.silentText) {
      this.screenShake = Math.max(this.screenShake, 2.5);
    }

    // Lifesteal & Omnivamp
    if (p.stats.lifesteal > 0 && (opts.isAuto || (opts.isSkill && p.effects.has('omnivamp')))) {
      const heal = total * p.stats.lifesteal;
      p.hp = Math.min(p.stats.maxHp, p.hp + heal);
    }

    // Burn on hit (Red Buff / Searing Brand)
    if (opts.isAuto && p.effects.has('burn_on_hit')) {
      e.burnTimer = 2.0;
      e.burnDps = 12 + e.maxHp * 0.01;
    }

    // Rampage Cleave splash on auto attacks
    if (opts.isAuto && p.effects.has('cleave')) {
      const splash = Math.round(total * 0.4);
      for (const other of [...this.enemies]) {
        if (other.id !== e.id && Math.hypot(other.x - e.x, other.y - e.y) <= 84 + other.r) {
          this.damageEnemy(other, splash, { color: '#FACC15', silentText: true });
        }
      }
    }

    // Echo Grimoire arcane explosion on skill hits
    if (opts.isSkill && p.effects.has('echo') && !opts.silentText) {
      const echoDmg = Math.round(35 + p.stats.ap * 0.55);
      this.rings.push({ x: e.x, y: e.y, r: 8, maxR: 72, color: '#A78BFA', life: 0.22, maxLife: 0.22 });
      for (const other of [...this.enemies]) {
        if (other.id !== e.id && Math.hypot(other.x - e.x, other.y - e.y) <= 72 + other.r) {
          this.damageEnemy(other, echoDmg, { color: '#A78BFA', silentText: true });
        }
      }
    }

    if (!opts.silentText) {
      this.addFloat(
        e.x + this.rng.range(-10, 10),
        e.y - e.r - 6,
        opts.crit ? `${total}!` : String(total),
        opts.crit ? '#FDE047' : opts.color ?? '#FFFFFF',
        opts.crit ? 16 : 13
      );
    }
    this.spawnParticles(e.x, e.y, opts.color ?? '#FFFFFF', opts.crit ? 7 : 3, 110);

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity): void {
    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);

    const p = this.player;
    this.kills += 1;
    if (e.kind !== 'turret' && e.kind !== 'boss_void') this.cs += 1;
    this.score += e.kind === 'boss_void' ? 5000 : e.kind === 'drake' ? 1800 : e.kind === 'turret' ? 1200 : e.gold * 5 + 80;
    sfx.kill();
    this.spawnParticles(e.x, e.y, ENEMY_CFG[e.kind].color, e.kind === 'boss_void' ? 55 : 14, 210);

    // Kills refund a bit of Ultimate cooldown so you feel hyped in a 3-min run!
    p.rCd = Math.max(0, p.rCd - (ENEMY_CFG[e.kind].heavy ? 4 : 0.45));

    // Feast augment heal on kill
    if (p.effects.has('heal_on_kill')) {
      p.hp = Math.min(p.stats.maxHp, p.hp + 10 + p.stats.maxHp * 0.015);
    }

    // Authentic Krugs mechanic: Big Stoneshell splits into 2 Pebbleshells!
    if (e.kind === 'krug') {
      this.spawnEnemy('krug_small', e.x - 20, e.y, false);
      this.spawnEnemy('krug_small', e.x + 20, e.y, false);
    }

    // Buff / Soul rewards!
    if (e.kind === 'red_brute' && !p.buffs.red) {
      p.buffs.red = true;
      this.recomputeStats(false);
      sfx.announce();
      this.showBanner({ en: 'CRIMSON BUFF ACQUIRED!', zh: '已获得红色增益（灼烧 + 回复）！' }, 2.2);
    } else if (e.kind === 'blue_sentinel' && !p.buffs.blue) {
      p.buffs.blue = true;
      this.recomputeStats(false);
      sfx.announce();
      this.showBanner({ en: 'AZURE BUFF ACQUIRED!', zh: '已获得蓝色增益（急速 + 移速）！' }, 2.2);
    } else if (e.kind === 'drake' && !p.buffs.soul) {
      p.buffs.soul = true;
      this.recomputeStats(false);
      sfx.announce();
      this.showBanner({ en: 'INFERNO DRAKE SOUL CLAIMED!', zh: '已夺取炼狱龙魂（全伤害 +15%）！' }, 2.5);
    } else if (e.kind === 'turret') {
      sfx.explosion();
      this.screenShake = 14;
      this.showBanner({ en: 'TURRET DESTROYED — VOID NEST OPEN!', zh: '防御塔已摧毁 · 虚空巢穴开启！' }, 2.4);
    }

    // Spawn Brotato-style magnetic gold coins!
    if (e.gold > 0) {
      const totalGold = Math.round(e.gold * (1 + p.stats.goldGain));
      const pieces = totalGold >= 100 ? 5 : totalGold >= 45 ? 3 : 1;
      const per = Math.max(1, Math.round(totalGold / pieces));
      for (let i = 0; i < pieces; i++) {
        const a = this.rng.range(0, Math.PI * 2);
        const sp = this.rng.range(55, 130);
        this.coins.push({
          id: this.nextId++,
          x: e.x,
          y: e.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          value: per,
          life: 14,
          magnetized: false
        });
      }
    }

    // XP & Level-Up!
    if (e.xp > 0 && p.level < MAX_LEVEL) {
      p.xp += e.xp;
      while (p.xp >= p.xpNext && p.level < MAX_LEVEL) {
        p.xp -= p.xpNext;
        p.level += 1;
        p.xpNext = Math.round(p.xpNext * 1.24 + 22);
        this.recomputeStats(false);
        p.hp = Math.min(p.stats.maxHp, p.hp + Math.round(p.stats.maxHp * 0.12));
        sfx.levelUp();
        this.rings.push({ x: p.x, y: p.y, r: 10, maxR: 95, color: '#FACC15', life: 0.4, maxLife: 0.4 });
        this.addFloat(p.x, p.y - 36, `LEVEL ${p.level}!`, '#FDE047', 17);
      }
    }
  }

  private hurtPlayer(rawDmg: number, attacker?: EnemyEntity): void {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    let dmg = armorMitigation(rawDmg, p.stats.armor);
    if (p.crescentGuardTimer > 0) dmg *= 0.6;
    const finalDmg = Math.max(1, Math.round(dmg));

    p.hp = Math.max(0, p.hp - finalDmg);
    p.hitFlash = 1;
    p.invulnTimer = 0.22;
    p.damageVignette = Math.min(1, p.damageVignette + 0.75);
    p.recallTimer = 0;
    this.damageTaken += finalDmg;
    this.screenShake = Math.max(this.screenShake, 8.5);
    sfx.hurt();
    this.addFloat(p.x, p.y - 24, `-${finalDmg}`, '#FB7185', 16);

    // Bramble Plate thorns reflection
    if (attacker && p.effects.has('thorns')) {
      this.damageEnemy(attacker, Math.round(20 + p.stats.armor * 0.6), { color: '#FDE047', silentText: true });
    }

    if (p.hp <= 0) {
      if (p.revivesUsed < p.reviveSources) {
        p.revivesUsed += 1;
        p.hp = Math.round(p.stats.maxHp * 0.5);
        p.invulnTimer = 2.0;
        this.hitstop = 0.2;
        sfx.levelUp();
        this.rings.push({ x: p.x, y: p.y, r: 16, maxR: 160, color: '#FDE047', life: 0.55, maxLife: 0.55 });
        this.addFloat(p.x, p.y - 36, 'GUARDIAN REVIVE!', '#FDE047', 19);
      } else if (!this.attract) {
        this.phase = 'defeat';
        sfx.defeat();
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      if (proj.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      proj.trail.push({ x: proj.x, y: proj.y });
      if (proj.trail.length > 5) proj.trail.shift();

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.x < INNER.left || proj.x > INNER.right || proj.y < INNER.top || proj.y > INNER.bottom) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Rocks block enemy projectiles (Isaac-style tactical cover!)
      if (!proj.fromPlayer) {
        const hitRock = this.currentRoom.obstacles.some(
          (o) => o.kind === 'rock' && Math.hypot(proj.x - o.x, proj.y - o.y) <= o.r + proj.r - 3
        );
        if (hitRock) {
          this.spawnParticles(proj.x, proj.y, proj.color, 4, 70);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (proj.fromPlayer) {
        let consumed = false;
        for (const e of [...this.enemies]) {
          if (proj.hitIds.has(e.id)) continue;
          if (Math.hypot(proj.x - e.x, proj.y - e.y) <= proj.r + e.r) {
            proj.hitIds.add(e.id);
            this.damageEnemy(e, proj.dmg, { isAuto: true, crit: proj.crit, color: proj.color });
            if (p.effects.has('chain_arc') && p.attackCount % 4 === 0 && proj.hitIds.size === 1) {
              this.triggerChainArc(e);
            }
            if (proj.pierce > 0) proj.pierce -= 1;
            else {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) this.projectiles.splice(i, 1);
      } else if (Math.hypot(proj.x - p.x, proj.y - p.y) <= proj.r + p.r - 3) {
        this.projectiles.splice(i, 1);
        if (proj.kind === 'siege_shell') {
          this.rings.push({ x: proj.x, y: proj.y, r: 8, maxR: 58, color: '#F59E0B', life: 0.24, maxLife: 0.24 });
          sfx.explosion();
        }
        this.hurtPlayer(proj.dmg);
      }
    }
  }

  private spawnGroundTrap(
    kind: GroundTrap['kind'],
    x: number,
    y: number,
    r: number,
    life: number,
    dmg: number
  ): void {
    const color = kind === 'acid_pool' ? '#4ADE80' : kind === 'lava_pool' ? '#F97316' : '#F43F5E';
    this.traps.push({
      id: this.nextId++,
      kind,
      x,
      y,
      r,
      life,
      maxLife: life,
      tickTimer: 0.22,
      dmg,
      triggered: false,
      color
    });
  }

  private updateTraps(dt: number): void {
    const p = this.player;
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.traps.splice(i, 1);
        continue;
      }

      const d = Math.hypot(p.x - tr.x, p.y - tr.y);
      if (tr.kind === 'snare_trap') {
        if (!tr.triggered && d <= tr.r + p.r - 4) {
          tr.triggered = true;
          tr.life = Math.min(tr.life, 0.55);
          p.rootTimer = Math.max(p.rootTimer, 0.65);
          this.hurtPlayer(tr.dmg);
          sfx.explosion();
          this.rings.push({ x: tr.x, y: tr.y, r: 8, maxR: tr.r * 1.8, color: '#F43F5E', life: 0.28, maxLife: 0.28 });
          this.addFloat(p.x, p.y - 34, 'SNARED!', '#FB7185', 17);
        }
      } else {
        // Bubbling Acid / Lava Pool — deals rapid DoT & slows while standing inside!
        if (d <= tr.r + p.r - 6) {
          p.slowTimer = Math.max(p.slowTimer, 0.35);
          tr.tickTimer -= dt;
          if (tr.tickTimer <= 0) {
            tr.tickTimer = 0.36;
            this.hurtPlayer(tr.dmg);
            this.spawnParticles(p.x, p.y, tr.color, 5, 85);
          }
        }
      }
    }
  }

  private updateZones(dt: number): void {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (z.erupted) {
        z.eruptTimer = (z.eruptTimer ?? 0) - dt;
        if ((z.eruptTimer ?? 0) <= 0) this.zones.splice(i, 1);
        continue;
      }
      z.timer -= dt;
      if (z.timer > 0) continue;

      if (z.kind === 'arrow_rain') {
        sfx.arrow();
        this.rings.push({ x: z.x, y: z.y, r: 20, maxR: z.r, color: '#7DE3FF', life: 0.25, maxLife: 0.25 });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.r + e.r) {
            this.damageEnemy(e, z.dmg, { isSkill: true, color: '#7DE3FF' });
          }
        }
        z.ticksLeft = (z.ticksLeft ?? 1) - 1;
        if (z.ticksLeft > 0) {
          z.timer = z.maxTimer;
          continue;
        }
      } else if (z.kind === 'meteor') {
        sfx.explosion();
        this.rings.push({ x: z.x, y: z.y, r: 10, maxR: z.r, color: '#C084FC', life: 0.3, maxLife: 0.3 });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.r + e.r) {
            this.damageEnemy(e, z.dmg, { isSkill: true, crit: true, color: '#C084FC' });
          }
        }
      } else if (z.kind === 'rupture_spikes') {
        // Cho'Gath Q Eruption: Spikes shoot upward, burst damage + 0.55s knock-up root, stay visible 0.5s!
        sfx.explosion();
        this.screenShake = Math.max(this.screenShake, 7);
        this.rings.push({ x: z.x, y: z.y, r: 10, maxR: z.r * 1.15, color: z.color, life: 0.3, maxLife: 0.3 });
        this.spawnParticles(z.x, z.y, z.color, 16, 175);
        if (Math.hypot(this.player.x - z.x, this.player.y - z.y) <= z.r + this.player.r - 6) {
          this.player.rootTimer = Math.max(this.player.rootTimer, 0.55);
          this.hurtPlayer(z.dmg);
          this.addFloat(this.player.x, this.player.y - 36, 'RUPTURED!', '#FDA4AF', 16);
        }
        z.erupted = true;
        z.eruptTimer = 0.52;
        continue;
      } else if (z.kind === 'rift_line') {
        // Ground Fissure Line Eruption!
        sfx.explosion();
        this.screenShake = Math.max(this.screenShake, 8);
        const len = z.length ?? 360;
        const ang = z.angle ?? 0;
        const x2 = z.x + Math.cos(ang) * len;
        const y2 = z.y + Math.sin(ang) * len;
        if (pointSegDist(this.player.x, this.player.y, z.x, z.y, x2, y2) <= (z.width ?? 56) * 0.5 + this.player.r - 4) {
          this.hurtPlayer(z.dmg);
        }
        z.erupted = true;
        z.eruptTimer = 0.42;
        continue;
      } else {
        sfx.explosion();
        this.rings.push({ x: z.x, y: z.y, r: 10, maxR: z.r, color: z.color, life: 0.28, maxLife: 0.28 });
        if (Math.hypot(this.player.x - z.x, this.player.y - z.y) <= z.r + this.player.r - 6) {
          this.hurtPlayer(z.dmg);
        }
      }
      this.zones.splice(i, 1);
    }
  }

  private updateCoins(dt: number): void {
    const p = this.player;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.coins.splice(i, 1);
        continue;
      }

      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const d = Math.hypot(dx, dy);

      // Auto-vacuum all coins once the room is clear, or when inside pickupRange!
      if (!this.roomLocked || d <= p.stats.pickupRange) {
        c.magnetized = true;
      }
      if (c.magnetized && d > 1) {
        const pull = 620;
        c.vx = (dx / d) * pull;
        c.vy = (dy / d) * pull;
      } else {
        c.vx *= 0.9;
        c.vy *= 0.9;
      }

      c.x = clamp(c.x + c.vx * dt, INNER.left + 12, INNER.right - 12);
      c.y = clamp(c.y + c.vy * dt, INNER.top + 12, INNER.bottom - 12);

      if (d <= p.r + 16) {
        p.gold += c.value;
        p.goldEarned += c.value;
        sfx.coin();
        this.addFloat(p.x, p.y - 20, `+${c.value}g`, '#FACC15', 13);
        this.coins.splice(i, 1);
      }
    }
  }

  private checkRoomClear(dt: number): void {
    if (this.pendingDraftAfterClear) {
      this.clearPauseTimer -= dt;
      if (this.clearPauseTimer <= 0) {
        this.pendingDraftAfterClear = false;
        this.openAugmentDraft(this.currentRoom.type);
      }
      return;
    }

    if (!this.roomLocked) return;
    const allSpawned = this.pendingWaves.every((w) => w.done);
    if (!allSpawned || this.enemies.length > 0) return;

    const room = this.currentRoom;
    room.cleared = true;
    this.roomLocked = false;
    this.roomsCleared += 1;
    this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer);
    this.zones = [];
    this.traps = [];

    if (this.attract) {
      // Loop attract showcase cleanly
      room.cleared = false;
      this.enterRoom(room.id, null);
      return;
    }

    if (room.type === 'boss') {
      const timeBonus = Math.round(Math.max(0, TIME_LIMIT - this.elapsedSeconds) * 85);
      this.score += 4000 + timeBonus + this.roomsCleared * 400;
      this.phase = 'victory';
      sfx.victory();
      return;
    }

    sfx.doorOpen();
    sfx.coin();
    this.score += 500;

    // Generous Room-Clear Gold Bounty so players can build 3-5 full Legendaries across a 3-min run!
    const baseBounty =
      room.type === 'drake' || room.type === 'turret'
        ? 560
        : room.type === 'jungle_red' || room.type === 'jungle_blue'
          ? 420
          : 320;
    const bounty = Math.round(baseBounty * this.player.stats.goldGain);
    this.player.gold += bounty;
    this.player.goldEarned += bounty;
    this.addFloat(this.player.x, this.player.y - 34, `+${bounty}g CLEAR BOUNTY!`, '#FACC15', 16);

    this.showBanner({ en: `ROOM CLEARED (+${bounty}g) — RUNE AUGMENT READY!`, zh: `房间清空 (+${bounty}g) · 选择符文强化！` }, 1.6);
    this.pendingDraftAfterClear = true;
    this.clearPauseTimer = 0.7;
  }

  private checkDoorTransition(): void {
    if (this.roomLocked || this.doorCooldown > 0 || this.attract) return;
    const room = this.currentRoom;
    const p = this.player;
    const edgeTol = 20;
    const doorHalf = DOOR_HALF + 28;

    const tryGo = (dir: Dir) => {
      if (!room.doors[dir]) return;
      const nb = this.findNeighbor(room, dir);
      if (!nb) return;
      // Turret guards the Boss Nest!
      if (nb.type === 'boss' && room.type === 'turret' && !room.cleared) return;
      this.enterRoom(nb.id, OPPOSITE[dir]);
    };

    if (room.doors.n && p.y <= INNER.top + p.r + edgeTol && Math.abs(p.x - W / 2) <= doorHalf) tryGo('n');
    else if (room.doors.s && p.y >= INNER.bottom - p.r - edgeTol && Math.abs(p.x - W / 2) <= doorHalf) tryGo('s');
    else if (room.doors.w && p.x <= INNER.left + p.r + edgeTol && Math.abs(p.y - H / 2) <= doorHalf) tryGo('w');
    else if (room.doors.e && p.x >= INNER.right - p.r - edgeTol && Math.abs(p.y - H / 2) <= doorHalf) tryGo('e');
  }

  private resolveArenaAndRocks(entity: { x: number; y: number; r: number }, allowDoorIndent: boolean): void {
    const pad = allowDoorIndent && !this.roomLocked ? 4 : 0;
    entity.x = clamp(entity.x, INNER.left + entity.r - pad, INNER.right - entity.r + pad);
    entity.y = clamp(entity.y, INNER.top + entity.r - pad, INNER.bottom - entity.r + pad);

    for (const o of this.currentRoom.obstacles) {
      if (o.kind !== 'rock') continue;
      const dx = entity.x - o.x;
      const dy = entity.y - o.y;
      const d = Math.hypot(dx, dy);
      const minD = entity.r + o.r;
      if (d < minD && d > 0.01) {
        entity.x = o.x + (dx / d) * minD;
        entity.y = o.y + (dy / d) * minD;
      }
    }
  }

  private updateVfx(dt: number): void {
    this.screenShake = Math.max(0, this.screenShake - dt * 22);
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.whips.length - 1; i >= 0; i--) {
      this.whips[i].life -= dt;
      if (this.whips[i].life <= 0) this.whips.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) this.rings.splice(i, 1);
      else r.r = r.maxR * (0.15 + 0.85 * (1 - r.life / r.maxLife));
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
      else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.92;
        pt.vy *= 0.92;
      }
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }

  private spawnParticles(x: number, y: number, color: string, count: number, maxSpeed: number): void {
    for (let i = 0; i < count; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const sp = this.rng.range(maxSpeed * 0.25, maxSpeed);
      const life = this.rng.range(0.18, 0.45);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: this.rng.range(2.2, 5.0),
        color,
        life,
        maxLife: life
      });
    }
  }

  private addFloat(x: number, y: number, text: string, color: string, size: number): void {
    let offsetY = y;
    for (const f of this.floats) {
      if (f.life > f.maxLife * 0.45 && Math.hypot(f.x - x, f.y - offsetY) < 32) {
        offsetY -= 22;
      }
    }
    this.floats.push({ x, y: offsetY, vy: -38, text, color, size, life: 0.72, maxLife: 0.72 });
  }

  getHudSnapshot(): HudSnapshot {
    const p = this.player;
    const hero = HEROES[p.heroId];
    const room = this.currentRoom;
    const info = ROOM_INFO[room.type];
    const major = this.enemies.find(
      (e) => e.kind === 'boss_void' || e.kind === 'drake' || e.kind === 'turret' || e.kind === 'red_brute' || e.kind === 'blue_sentinel'
    );
    const qMaxCd = hasteCooldown(hero.q.cooldown, p.stats.abilityHaste);
    const rMaxCd = hasteCooldown(hero.r.cooldown * (p.effects.has('ult_hunter') ? 0.5 : 1), p.stats.abilityHaste);
    const flashMaxCd = hasteCooldown(p.effects.has('phase_flash') ? 7 : 14, p.stats.abilityHaste * 0.5);

    return {
      phase: this.phase,
      attract: this.attract,
      seed: this.seed,
      heroId: p.heroId,
      timeRemaining: Math.max(0, TIME_LIMIT - this.elapsedSeconds),
      elapsedSeconds: this.elapsedSeconds,
      score: this.score,
      kills: this.kills,
      cs: this.cs,
      roomsCleared: this.roomsCleared,
      totalCombatRooms: this.rooms.length - 1,
      currentRoomId: this.currentRoomId,
      rooms: this.rooms.map((r) => ({ ...r })),
      roomLocked: this.roomLocked,
      roomTitle: info.title,
      roomObjective: info.objective,
      bannerText: this.bannerText,
      bannerTimer: this.bannerTimer,
      majorName: major ? ENEMY_CFG[major.kind].name : null,
      majorHp: major ? Math.max(0, major.hp) : 0,
      majorMaxHp: major ? major.maxHp : 0,
      majorPhase: major ? major.bossPhase : 1,
      hp: Math.min(p.stats.maxHp, Math.ceil(p.hp)),
      maxHp: p.stats.maxHp,
      level: p.level,
      xp: p.xp,
      xpNext: p.xpNext,
      gold: p.gold,
      goldEarned: p.goldEarned,
      inBush: p.inBush,
      inFountain: this.isInFountain(),
      nearShop: this.isNearShop(),
      recalling: p.recallTimer > 0,
      recallProgress: p.recallTimer > 0 ? 1 - p.recallTimer / 1.1 : 0,
      qCd: p.qCd,
      qMaxCd,
      rCd: p.rCd,
      rMaxCd,
      flashCd: p.flashCd,
      flashMaxCd,
      stats: { ...p.stats },
      buffs: { ...p.buffs },
      items: [...p.items],
      augments: [...p.augments],
      draftChoices: [...this.draftChoices],
      rerollsLeft: this.rerollsLeft,
      damageDealt: this.damageDealt,
      damageTaken: this.damageTaken,
      damageVignette: p.damageVignette,
      hasReviveLeft: p.revivesUsed < p.reviveSources
    };
  }
}

export { MAX_ITEMS };

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function normAngle(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function pointSegDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
