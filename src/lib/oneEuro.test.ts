import { describe, expect, it } from 'vitest';
import { OneEuroFilter } from './oneEuro';

describe('OneEuroFilter', () => {
  it('passes the first value through and holds a steady value', () => {
    const filter = new OneEuroFilter({ minCutoff: 1, beta: 0 });
    expect(filter.filter(0.5, 0)).toBe(0.5);
    for (let t = 33; t < 1000; t += 33) expect(filter.filter(0.5, t)).toBeCloseTo(0.5);
  });

  it('removes most of the jitter of a hand held still', () => {
    const filter = new OneEuroFilter({ minCutoff: 1, beta: 5 });
    let maxDeviation = 0;
    for (let i = 0; i < 60; i++) {
      const noisy = 0.5 + (i % 2 === 0 ? 0.01 : -0.01); // ±1% of the screen, every frame
      const out = filter.filter(noisy, i * 33);
      if (i > 10) maxDeviation = Math.max(maxDeviation, Math.abs(out - 0.5));
    }
    expect(maxDeviation).toBeLessThan(0.004);
  });

  it('follows a fast movement closely (adaptive cutoff)', () => {
    const steady = new OneEuroFilter({ minCutoff: 1, beta: 0 });
    const adaptive = new OneEuroFilter({ minCutoff: 1, beta: 5 });
    let lagSteady = 0;
    let lagAdaptive = 0;
    for (let i = 0; i <= 15; i++) {
      const target = i / 15; // sweep across the screen in half a second
      lagSteady = target - steady.filter(target, i * 33);
      lagAdaptive = target - adaptive.filter(target, i * 33);
    }
    expect(lagAdaptive).toBeLessThan(lagSteady / 2);
  });

  it('starts over after reset', () => {
    const filter = new OneEuroFilter({ minCutoff: 1, beta: 0 });
    filter.filter(0, 0);
    filter.filter(0, 33);
    filter.reset();
    expect(filter.filter(1, 66)).toBe(1);
  });
});
