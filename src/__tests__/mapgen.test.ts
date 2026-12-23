import { describe, expect, it } from 'vitest';
import { ROOM_COUNT } from '../game/constants';
import { generateMap } from '../game/mapgen';
import { SeededRng } from '../game/rng';

describe('Isaac-style Rift map generator', () => {
  it('generates 8 connected rooms with required MOBA room types and deterministic layout', () => {
    const mapA = generateMap(new SeededRng('RIFT-SEED-1'));
    const mapB = generateMap(new SeededRng('RIFT-SEED-1'));
    expect(mapA.length).toBe(ROOM_COUNT);
    expect(mapA.map((r) => `${r.gx},${r.gy}:${r.type}`)).toEqual(mapB.map((r) => `${r.gx},${r.gy}:${r.type}`));

    const types = new Set(mapA.map((r) => r.type));
    expect(types.has('start')).toBe(true);
    expect(types.has('lane')).toBe(true);
    expect(types.has('jungle_red')).toBe(true);
    expect(types.has('jungle_blue')).toBe(true);
    expect(types.has('krugs')).toBe(true);
    expect(types.has('turret')).toBe(true);
    expect(types.has('drake')).toBe(true);
    expect(types.has('boss')).toBe(true);
  });

  it('places the Outer Turret directly guarding the Boss Nest', () => {
    const map = generateMap(new SeededRng('GUARD-CHECK'));
    const boss = map.find((r) => r.type === 'boss')!;
    const turret = map.find((r) => r.type === 'turret')!;
    const manhattan = Math.abs(boss.gx - turret.gx) + Math.abs(boss.gy - turret.gy);
    expect(manhattan).toBe(1);
    expect(boss.dist).toBeGreaterThanOrEqual(3);
  });
});
