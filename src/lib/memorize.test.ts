import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MEMORIZE,
  isMemorizing,
  nextStep,
  normalizeRange,
  pauseMs,
  progressLabel,
  repeatLabel,
  type MemorizePosition,
  type MemorizeSettings,
} from './memorize';

const ctx = { ayatCount: 7, autoContinue: true, ayatDurationSec: 6.4 };

/** Follows the steps from a start position and lists the ayat heard, up to a limit. */
function sequence(settings: MemorizeSettings, start: number, context = ctx, limit = 60): number[] {
  const heard: number[] = [start];
  let position: MemorizePosition = { ayat: start, played: 1, pass: 1 };
  for (let i = 0; i < limit; i++) {
    const step = nextStep(position, settings, context);
    if (step.kind === 'stop') break;
    position = step.position;
    heard.push(position.ayat);
  }
  return heard;
}

describe('nextStep', () => {
  it('without memorisation behaves like before: next ayat while auto-continue is on, then stop', () => {
    expect(sequence(DEFAULT_MEMORIZE, 5)).toEqual([5, 6, 7]);
    expect(sequence(DEFAULT_MEMORIZE, 5, { ...ctx, autoContinue: false })).toEqual([5]);
    expect(nextStep({ ayat: 5, played: 1, pass: 1 }, DEFAULT_MEMORIZE, ctx)).toMatchObject({ pauseMs: 0 });
  });

  it('repeats each ayat the chosen number of times', () => {
    expect(sequence({ ...DEFAULT_MEMORIZE, repeatEach: 3 }, 6)).toEqual([6, 6, 6, 7, 7, 7]);
  });

  it('plays a range, then goes back to its start for each extra pass', () => {
    const settings = { ...DEFAULT_MEMORIZE, range: { from: 2, to: 4 }, rangeRepeat: 2 };
    expect(sequence(settings, 2)).toEqual([2, 3, 4, 2, 3, 4]);
  });

  it('combines repetition with a range', () => {
    const settings = { ...DEFAULT_MEMORIZE, repeatEach: 2, range: { from: 1, to: 2 }, rangeRepeat: 2 };
    expect(sequence(settings, 1)).toEqual([1, 1, 2, 2, 1, 1, 2, 2]);
  });

  it('loops a range until stopped when the range repeat is endless', () => {
    const settings = { ...DEFAULT_MEMORIZE, range: { from: 3, to: 4 }, rangeRepeat: Infinity };
    expect(sequence(settings, 3, ctx, 7)).toEqual([3, 4, 3, 4, 3, 4, 3, 4]);
  });

  it('ignores the range for an ayat outside it, and stops the range even if auto-continue is off', () => {
    const settings = { ...DEFAULT_MEMORIZE, range: { from: 2, to: 3 } };
    expect(sequence(settings, 5)).toEqual([5, 6, 7]);
    expect(sequence(settings, 2, { ...ctx, autoContinue: false })).toEqual([2, 3]);
  });

  it('waits between readings when a pause is chosen', () => {
    const settings = { ...DEFAULT_MEMORIZE, repeatEach: 2, pause: 'ayat' as const };
    expect(nextStep({ ayat: 1, played: 1, pass: 1 }, settings, ctx)).toEqual({
      kind: 'play',
      position: { ayat: 1, played: 2, pass: 1 },
      pauseMs: 6400,
    });
  });
});

describe('pauseMs', () => {
  it('maps the options to milliseconds, with sane limits for "as long as the ayat"', () => {
    expect(pauseMs('none', 5)).toBe(0);
    expect(pauseMs('3', 5)).toBe(3000);
    expect(pauseMs('5', 5)).toBe(5000);
    expect(pauseMs('ayat', 0.2)).toBe(1000);
    expect(pauseMs('ayat', 300)).toBe(60_000);
    expect(pauseMs('ayat', Number.NaN)).toBe(3000);
  });
});

describe('normalizeRange, isMemorizing, repeatLabel', () => {
  it('keeps a range inside the surah and in order', () => {
    expect(normalizeRange(5, 2, 7)).toEqual({ from: 2, to: 5 });
    expect(normalizeRange(0, 99, 7)).toEqual({ from: 1, to: 7 });
    expect(normalizeRange(3, 3, 7)).toEqual({ from: 3, to: 3 });
  });

  it('knows when memorisation is on, and labels repeat counts', () => {
    expect(isMemorizing(DEFAULT_MEMORIZE)).toBe(false);
    expect(isMemorizing({ ...DEFAULT_MEMORIZE, repeatEach: 3 })).toBe(true);
    expect(isMemorizing({ ...DEFAULT_MEMORIZE, pause: '3' })).toBe(true);
    expect(isMemorizing({ ...DEFAULT_MEMORIZE, range: { from: 1, to: 2 } })).toBe(true);
    expect(repeatLabel(3)).toBe('3×');
    expect(repeatLabel(Infinity)).toBe('Terus');
  });
});

describe('progressLabel', () => {
  const progress = { played: 3, repeatEach: 5, pass: 1, waiting: false };
  it('shows the ayat, the repetition, the pause and the range pass', () => {
    expect(progressLabel(2, null, DEFAULT_MEMORIZE)).toBe('Ayat 2');
    expect(progressLabel(2, { ...progress, repeatEach: 1, played: 1 }, DEFAULT_MEMORIZE)).toBe('Ayat 2');
    expect(progressLabel(2, progress, DEFAULT_MEMORIZE)).toBe('Ayat 2 · 3/5');
    expect(progressLabel(2, { ...progress, waiting: true }, DEFAULT_MEMORIZE)).toBe('Tirukan ayat 2');
    const looping = { ...DEFAULT_MEMORIZE, range: { from: 1, to: 3 }, rangeRepeat: 3 };
    expect(progressLabel(2, { ...progress, pass: 2 }, looping)).toBe('Ayat 2 · 3/5 · putaran 2');
  });
});
