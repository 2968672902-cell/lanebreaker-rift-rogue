import { describe, expect, it } from 'vitest';
import { GameEngine, type InputState } from '../game/engine';

const IDLE: InputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  qPressed: false,
  rPressed: false,
  flashPressed: false
};

describe('LANEBREAKER GameEngine', () => {
  it('supports starting gold shopping, component combining, and selling', () => {
    const eng = new GameEngine('lancer', 'SHOP-TEST', false);
    expect(eng.player.gold).toBe(500);
    expect(eng.buyItem('long_sword')).toBe(true); // 350g
    expect(eng.player.gold).toBe(150);
    expect(eng.player.items).toEqual(['long_sword']);

    eng.player.gold = 950; // enough to combine edge (1300 - 350 = 950)
    expect(eng.buyItem('edge')).toBe(true);
    expect(eng.player.gold).toBe(0);
    expect(eng.player.items).toEqual(['edge']);

    expect(eng.sellItem(0)).toBe(true);
    expect(eng.player.items).toEqual([]);
    expect(eng.player.gold).toBe(Math.round(1300 * 0.7));
  });

  it('auto-attacks enemies in combat rooms, triggers Q/R/Flash, and opens Augment Draft on room clear', () => {
    const eng = new GameEngine('archer', 'COMBAT-TEST', false);
    const lane = eng.rooms.find((r) => r.type === 'lane')!;
    eng.enterRoom(lane.id, 's');
    expect(eng.roomLocked).toBe(true);

    // Step past first minion wave delay (0.7s) + auto-fire
    for (let i = 0; i < 90; i++) eng.update(1 / 60, IDLE);
    expect(eng.enemies.length).toBeGreaterThan(0);

    // Cast Q, R, and Flash
    eng.update(0.05, { ...IDLE, qPressed: true, rPressed: true, flashPressed: true });
    expect(eng.player.qCd).toBeGreaterThan(0);
    expect(eng.player.rCd).toBeGreaterThan(0);
    expect(eng.player.flashCd).toBeGreaterThan(0);

    // Clear all waves & enemies -> unlocks room & opens Rune Augment 3-choice draft
    eng.pendingWaves.forEach((w) => {
      w.done = true;
    });
    eng.enemies = [];
    eng.update(0.05, IDLE);
    expect(eng.roomLocked).toBe(false);
    expect(eng.currentRoom.cleared).toBe(true);

    for (let i = 0; i < 20; i++) eng.update(0.05, IDLE);
    expect(eng.phase).toBe('augment');
    expect(eng.draftChoices.length).toBe(3);

    const pickId = eng.draftChoices[0].id;
    expect(eng.selectAugment(pickId)).toBe(true);
    expect(eng.phase).toBe('playing');
    expect(eng.player.augments.length).toBe(1);
  });

  it('transitions Void Leviathan Boss to Phase II below 50% HP and awards Victory upon defeat', () => {
    const eng = new GameEngine('exorcist', 'BOSS-TEST', false);
    const bossRoom = eng.rooms.find((r) => r.type === 'boss')!;
    eng.enterRoom(bossRoom.id, 's');
    for (let i = 0; i < 70; i++) eng.update(1 / 60, IDLE);

    const boss = eng.enemies.find((e) => e.kind === 'boss_void');
    expect(boss).toBeDefined();
    expect(boss!.bossPhase).toBe(1);

    boss!.hp = Math.floor(boss!.maxHp * 0.45);
    eng.update(0.05, IDLE);
    expect(boss!.bossPhase).toBe(2);

    // Defeat boss (step past Phase II hitstop)
    eng.enemies = [];
    for (let i = 0; i < 6; i++) eng.update(0.05, IDLE);
    expect(eng.phase).toBe('victory');
    expect(eng.score).toBeGreaterThan(4000);
  });

  it('triggers rupture_spikes eruption root, acid_pool DoT slow, and snare_trap snap with heavy damage', () => {
    const eng = new GameEngine('lancer', 'TRAPS-TEST', false);
    const startHp = eng.player.hp;

    // 1. Cho'Gath-Q-style rupture_spikes erupts under player -> heavy dmg + root + crimson hit vignette
    eng.zones.push({
      id: 9001,
      kind: 'rupture_spikes',
      fromPlayer: false,
      x: eng.player.x,
      y: eng.player.y,
      r: 72,
      timer: 0.08,
      maxTimer: 0.72,
      dmg: 115,
      color: '#C084FC'
    });
    for (let i = 0; i < 4; i++) eng.update(0.03, IDLE);
    expect(eng.player.hp).toBeLessThan(startHp - 50);
    expect(eng.player.rootTimer).toBeGreaterThan(0.2);
    expect(eng.player.damageVignette).toBeGreaterThan(0);
    expect(eng.zones.some((z) => z.id === 9001 && z.erupted === true)).toBe(true);

    // Clear invuln & test bubbling acid_pool DoT + slow
    eng.player.invulnTimer = 0;
    eng.player.rootTimer = 0;
    const hpBeforeAcid = eng.player.hp;
    eng.traps.push({
      id: 9002,
      kind: 'acid_pool',
      x: eng.player.x,
      y: eng.player.y,
      r: 58,
      life: 4.5,
      maxLife: 4.5,
      tickTimer: 0.02,
      dmg: 28,
      triggered: false,
      color: '#84CC16'
    });
    eng.update(0.05, IDLE);
    expect(eng.player.hp).toBeLessThan(hpBeforeAcid);
    expect(eng.player.slowTimer).toBeGreaterThan(0);

    // Clear invuln & test armed snare_trap snap + root
    eng.traps = [];
    eng.player.invulnTimer = 0;
    const hpBeforeSnare = eng.player.hp;
    eng.traps.push({
      id: 9003,
      kind: 'snare_trap',
      x: eng.player.x,
      y: eng.player.y,
      r: 36,
      life: 5.0,
      maxLife: 6.0, // armed (maxLife - life >= 0.45)
      tickTimer: 0,
      dmg: 64,
      triggered: false,
      color: '#C084FC'
    });
    eng.update(0.05, IDLE);
    expect(eng.player.hp).toBeLessThan(hpBeforeSnare);
    expect(eng.player.rootTimer).toBeGreaterThan(0.5);
    expect(eng.traps[0].triggered).toBe(true);
  });
});
