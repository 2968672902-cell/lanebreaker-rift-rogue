import { describe, expect, it } from 'vitest';
import { getDailyEventSeed, SeededRng } from '../game/rng';

describe('SeededRng determinism', () => {
  it('produces identical sequences for identical string seeds', () => {
    const a = new SeededRng('C9-BOOTH-2026');
    const b = new SeededRng('C9-BOOTH-2026');
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('produces distinct sequences for different seeds', () => {
    const a = new SeededRng('C9-ALPHA');
    const b = new SeededRng('C9-OMEGA');
    expect(a.next()).not.toEqual(b.next());
  });

  it('formats daily event seed cleanly', () => {
    const seed = getDailyEventSeed(new Date('2026-12-21T12:00:00Z'));
    expect(seed).toBe('C9-20261221');
  });
});
