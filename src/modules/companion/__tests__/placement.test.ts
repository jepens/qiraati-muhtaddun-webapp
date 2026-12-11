import { describe, expect, it } from 'vitest';
import { learnerHome } from '../lib/journey';
import { decideLevel, isPlacementAnswers, PLACEMENT_QUESTIONS } from '../lib/placement';
import type { PlacementAnswers } from '../types';

const allCombinations = (): PlacementAnswers[] => {
  const [letters, harakat, quran] = PLACEMENT_QUESTIONS.map((q) => q.options.map((o) => o.value));
  return letters.flatMap((l) =>
    harakat.flatMap((h) => quran.map((q) => ({ letters: l, harakat: h, quran: q }) as PlacementAnswers))
  );
};

describe('decideLevel', () => {
  it('places the four typical learners', () => {
    expect(decideLevel({ letters: 'none', harakat: 'cannot', quran: 'never' })).toBe('A');
    expect(decideLevel({ letters: 'all', harakat: 'slow', quran: 'never' })).toBe('B');
    expect(decideLevel({ letters: 'all', harakat: 'fluent', quran: 'halting' })).toBe('C');
    expect(decideLevel({ letters: 'all', harakat: 'fluent', quran: 'fluent' })).toBe('D');
  });

  it('starts anyone who does not know every letter at A', () => {
    expect(decideLevel({ letters: 'some', harakat: 'fluent', quran: 'fluent' })).toBe('A');
  });

  it('resolves contradicting answers to the lower level', () => {
    expect(decideLevel({ letters: 'none', harakat: 'fluent', quran: 'fluent' })).toBe('A');
    expect(decideLevel({ letters: 'all', harakat: 'cannot', quran: 'fluent' })).toBe('B');
    expect(decideLevel({ letters: 'all', harakat: 'fluent', quran: 'never' })).toBe('C');
  });

  it('maps all 27 combinations, and only all-fluent answers reach D', () => {
    const combos = allCombinations();
    expect(combos).toHaveLength(27);
    const levels = combos.map(decideLevel);
    expect(new Set(levels)).toEqual(new Set(['A', 'B', 'C', 'D']));
    expect(levels.filter((level) => level === 'D')).toHaveLength(1);
    expect(levels.filter((level) => level === 'A')).toHaveLength(18);
  });
});

describe('isPlacementAnswers', () => {
  it('accepts every complete set of valid answers', () => {
    for (const answers of allCombinations()) expect(isPlacementAnswers(answers)).toBe(true);
  });

  it('rejects missing, unknown or non-object answers', () => {
    expect(isPlacementAnswers({ letters: 'all', harakat: 'fluent' })).toBe(false);
    expect(isPlacementAnswers({ letters: 'all', harakat: 'fluent', quran: 'maybe' })).toBe(false);
    expect(isPlacementAnswers({ letters: 'fluent', harakat: 'fluent', quran: 'fluent' })).toBe(false);
    expect(isPlacementAnswers(null)).toBe(false);
    expect(isPlacementAnswers('A')).toBe(false);
  });
});

describe('learnerHome', () => {
  it('sends learners without a level to the placement test, others to their path', () => {
    expect(learnerHome(null)).toBe('/belajar/penempatan');
    expect(learnerHome({ level: null })).toBe('/belajar/penempatan');
    expect(learnerHome({ level: 'B' })).toBe('/belajar/jalur');
  });
});
