import { describe, expect, it } from 'vitest';
import seedSql from '../../../../supabase/migrations/20261211100100_seed_learn_lessons_level_a.sql?raw';
import { parseLessonContent, type LessonContent } from '../lib/lessonContent';
import type { LessonKind } from '../types';

// Reads the level A seed migration the way Postgres will, and checks the material itself:
// every lesson passes the same validation the lesson player uses, and the drill answers agree
// with the letter lessons, so a typo in the content fails CI instead of teaching it.

interface SeedRow {
  level: string;
  order: number;
  title: string;
  kind: LessonKind;
  status: string;
  content: LessonContent | null;
}

const ROW = /\('([A-D])', (\d+), '((?:[^']|'')*)', '(letter|drill|reading)', '(draft|published)', \$lesson\$([\s\S]*?)\$lesson\$::jsonb\)/g;

const rows: SeedRow[] = [...seedSql.matchAll(ROW)].map(([, level, order, title, kind, status, json]) => ({
  level,
  order: Number(order),
  title: title.replace(/''/g, "'"),
  kind: kind as LessonKind,
  status,
  content: parseLessonContent(kind as LessonKind, JSON.parse(json)),
}));

const letterLessons = rows.flatMap((row) => (row.content?.kind === 'letter' ? row.content.letters : []));
const nameOf = new Map(letterLessons.map((letter) => [letter.char, letter.name]));
const soundOf = new Map(letterLessons.map((letter) => [letter.voweled, letter.sound]));
const charOfName = new Map(letterLessons.map((letter) => [letter.name, letter.char]));

describe('level A seed', () => {
  it('has 16 draft lessons for level A, numbered 1 to 16', () => {
    expect(rows).toHaveLength(16);
    expect(rows.map((row) => row.order)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(rows.every((row) => row.level === 'A' && row.status === 'draft')).toBe(true);
    expect(seedSql).toContain('on conflict (level, order_index) do nothing');
  });

  it('every lesson passes the lesson-player validation', () => {
    for (const row of rows) expect(row.content, `${row.order} ${row.title}`).not.toBeNull();
  });

  it('keeps reading (audio-evaluated) lessons at or under one third', () => {
    const reading = rows.filter((row) => row.kind === 'reading').length;
    expect(reading).toBeGreaterThan(0);
    expect(reading / rows.length).toBeLessThanOrEqual(1 / 3);
  });

  it('introduces each of the 29 letters exactly once', () => {
    const chars = letterLessons.map((letter) => letter.char);
    expect(chars).toHaveLength(29);
    expect(new Set(chars).size).toBe(29);
    expect(new Set(letterLessons.map((letter) => letter.name)).size).toBe(29);
  });

  it('only drills and reads letters that an earlier lesson introduced', () => {
    const seen = new Set<string>();
    for (const row of rows) {
      const content = row.content!;
      if (content.kind === 'letter') content.letters.forEach((letter) => seen.add(letter.char));
      const arabic = content.kind === 'reading' ? content.text : content.kind === 'drill' ? content.questions.map((q) => `${q.display ?? ''} ${q.options.join(' ')}`).join(' ') : '';
      for (const char of arabic.match(/[ء-ي]/g) ?? []) {
        const base = char === 'أ' ? 'ا' : char;
        expect(seen.has(base), `lesson ${row.order} uses ${char} before it is introduced`).toBe(true);
      }
    }
  });

  it('drill answer keys agree with the letter lessons', () => {
    let checked = 0;
    for (const row of rows) {
      if (row.content?.kind !== 'drill') continue;
      for (const q of row.content.questions) {
        const correct = q.options[q.answer];
        const where = `lesson ${row.order}: ${q.prompt} ${q.display ?? ''}`;
        if (q.prompt === 'Huruf apa ini?' && q.display) {
          expect(correct, where).toBe(nameOf.get(q.display));
          checked++;
        } else if (q.prompt === 'Bagaimana membacanya?' && q.display) {
          expect(correct, where).toBe(soundOf.get(q.display));
          checked++;
        } else if (q.prompt.startsWith('Mana huruf ')) {
          const name = q.prompt.replace('Mana huruf ', '').replace(/\?$/, '');
          expect(correct, where).toBe(charOfName.get(name));
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(30);
  });
});
