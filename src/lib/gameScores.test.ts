import { describe, expect, it } from 'vitest';
import { canPostScore } from './gameScores';

describe('canPostScore', () => {
  it('lets permanent accounts post scores', () => {
    expect(canPostScore({ is_anonymous: false })).toBe(true);
    // Sessions from before anonymous sign-ins existed carry no flag; they are permanent accounts.
    expect(canPostScore({ is_anonymous: undefined })).toBe(true);
  });

  it('keeps guests and visitors off the leaderboard', () => {
    expect(canPostScore({ is_anonymous: true })).toBe(false);
    expect(canPostScore(null)).toBe(false);
    expect(canPostScore(undefined)).toBe(false);
  });
});
