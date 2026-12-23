import { describe, expect, it } from 'vitest';
import { AUGMENTS, rollAugments } from '../game/data/augments';
import { HEROES } from '../game/data/heroes';
import { canAfford, getItem, quotePurchase } from '../game/data/items';
import { SeededRng } from '../game/rng';
import { armorMitigation, computeStats, hasteCooldown } from '../game/stats';

describe('Stats, Augments, and MOBA Item Recipes', () => {
  it('computes MOBA ability haste and armor mitigation accurately', () => {
    expect(hasteCooldown(10, 100)).toBe(5);
    expect(armorMitigation(100, 100)).toBe(50);
  });

  it('discounts legendary item prices when recipe components are already owned', () => {
    const edge = getItem('edge')!; // 1300g = long_sword (350) + cloak (450)
    const inv = ['long_sword', 'cloak'];
    const quote = quotePurchase(edge, inv);
    expect(quote.cost).toBe(500);
    expect(quote.consume).toEqual([0, 1]);
    expect(quote.slotsAfter).toBe(1);
    expect(canAfford(edge, inv, 500)).toBe(true);
    expect(canAfford(edge, inv, 499)).toBe(false);
  });

  it('rolls 3 distinct augments and applies stats + buffs cleanly', () => {
    expect(AUGMENTS.length).toBe(24);
    const rng = new SeededRng('AUG-TEST');
    const choices = rollAugments(rng, ['silver', 'gold', 'prismatic'], new Set());
    expect(choices.length).toBe(3);
    expect(new Set(choices.map((a) => a.id)).size).toBe(3);

    const base = computeStats(HEROES.lancer, 1, [], [], { red: false, blue: false, soul: false });
    const buffed = computeStats(HEROES.lancer, 5, choices, ['edge'], { red: true, blue: true, soul: true });
    expect(buffed.stats.maxHp).toBeGreaterThan(base.stats.maxHp);
    expect(buffed.stats.ad).toBeGreaterThan(base.stats.ad);
    expect(buffed.stats.abilityHaste).toBeGreaterThanOrEqual(30);
    expect(buffed.effects.has('burn_on_hit')).toBe(true);
  });
});
