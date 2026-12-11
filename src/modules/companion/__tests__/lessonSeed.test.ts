import { describe, expect, it } from 'vitest';
import seedA from '../../../../supabase/migrations/20261211100100_seed_learn_lessons_level_a.sql?raw';
import seedB from '../../../../supabase/migrations/20261211110000_seed_learn_lessons_level_b.sql?raw';
import { parseLessonContent, type LessonContent } from '../lib/lessonContent';
import type { LessonKind } from '../types';

// Reads the seed migrations the way Postgres will, and checks the material itself: every
// lesson passes the same validation the lesson player uses, and the drill answers agree with
// the letter sounds, so a typo in the content fails CI instead of teaching it.

interface SeedRow {
  level: string;
  order: number;
  title: string;
  kind: LessonKind;
  status: string;
  content: LessonContent | null;
}

const ROW = /\('([A-D])', (\d+), '((?:[^']|'')*)', '(letter|drill|reading)', '(draft|published)', \$lesson\$([\s\S]*?)\$lesson\$::jsonb\)/g;

const parseSeed = (sql: string): SeedRow[] =>
  [...sql.matchAll(ROW)].map(([, level, order, title, kind, status, json]) => ({
    level,
    order: Number(order),
    title: title.replace(/''/g, "'"),
    kind: kind as LessonKind,
    status,
    content: parseLessonContent(kind as LessonKind, JSON.parse(json)),
  }));

const rowsA = parseSeed(seedA);
const rowsB = parseSeed(seedB);

const letterLessons = rowsA.flatMap((row) => (row.content?.kind === 'letter' ? row.content.letters : []));
const nameOf = new Map(letterLessons.map((letter) => [letter.char, letter.name]));
const soundOf = new Map(letterLessons.map((letter) => [letter.voweled, letter.sound]));
const charOfName = new Map(letterLessons.map((letter) => [letter.name, letter.char]));

describe('level A seed', () => {
  it('has 16 draft lessons for level A, numbered 1 to 16', () => {
    expect(rowsA).toHaveLength(16);
    expect(rowsA.map((row) => row.order)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(rowsA.every((row) => row.level === 'A' && row.status === 'draft')).toBe(true);
    expect(seedA).toContain('on conflict (level, order_index) do nothing');
  });

  it('every lesson passes the lesson-player validation', () => {
    for (const row of rowsA) expect(row.content, `${row.order} ${row.title}`).not.toBeNull();
  });

  it('keeps reading (audio-evaluated) lessons at or under one third', () => {
    const reading = rowsA.filter((row) => row.kind === 'reading').length;
    expect(reading).toBeGreaterThan(0);
    expect(reading / rowsA.length).toBeLessThanOrEqual(1 / 3);
  });

  it('introduces each of the 29 letters exactly once', () => {
    const chars = letterLessons.map((letter) => letter.char);
    expect(chars).toHaveLength(29);
    expect(new Set(chars).size).toBe(29);
    expect(new Set(letterLessons.map((letter) => letter.name)).size).toBe(29);
  });

  it('only drills and reads letters that an earlier lesson introduced', () => {
    const seen = new Set<string>();
    for (const row of rowsA) {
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
    for (const row of rowsA) {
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

// ── Level B ────────────────────────────────────────────────────────────────────

// How a word is read, derived only from the level A letter sounds: fathah keeps the letter's
// sound (ba, kho, ro), kasrah and dhammah swap its final vowel for i or u (bi, khi, ru). Alif
// and hamzah carry the bare vowel. Level B has no sukun, shaddah, tanwin or long vowels, so a
// letter without one of the three harakat is a content error.
const FATHAH = '\u064E';
const KASRAH = '\u0650';
const DHAMMAH = '\u064F';
const fathahSound = new Map(letterLessons.map((letter) => [letter.char, letter.sound]));

function transliterate(text: string): string {
  const plain = text.replace(/\u0640/g, ''); // tatweel only stretches the letter
  let out = '';
  for (let i = 0; i < plain.length; i++) {
    const char = plain[i];
    if (char === ' ') {
      out += ' ';
      continue;
    }
    const base = char === '\u0623' || char === '\u0625' ? '\u0627' : char;
    const sound = fathahSound.get(base);
    if (!sound) throw new Error(`unknown letter ${char} in ${text}`);
    const consonant = sound.replace(/[ao]$/, '');
    const mark = plain[i + 1];
    if (mark === FATHAH) out += sound;
    else if (mark === KASRAH) out += `${consonant}i`;
    else if (mark === DHAMMAH) out += `${consonant}u`;
    else throw new Error(`letter ${char} without fathah, kasrah or dhammah in ${text}`);
    i += 1;
  }
  return out;
}

const firstLetter = (word: string) => {
  const char = word.replace(/[\u064B-\u065F\u0640]/g, '').charAt(0);
  return char === '\u0623' || char === '\u0625' ? '\u0627' : char;
};

describe('transliterate (test helper)', () => {
  it('reads words from the level A letter sounds', () => {
    expect(transliterate('كَتَبَ')).toBe('kataba');
    expect(transliterate('كُتِبَ')).toBe('kutiba');
    expect(transliterate('خَلَقَ')).toBe('kholaqo');
    expect(transliterate('شَرِبَ')).toBe('syariba');
    expect(transliterate("عَلِمَ")).toBe("'alima");
    expect(transliterate('إِ')).toBe('i');
    expect(transliterate('بَـ')).toBe('ba');
    expect(() => transliterate('بْ')).toThrow();
  });
});

describe('level B seed', () => {
  it('has 12 draft lessons for level B, numbered 1 to 12', () => {
    expect(rowsB).toHaveLength(12);
    expect(rowsB.map((row) => row.order)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    expect(rowsB.every((row) => row.level === 'B' && row.status === 'draft')).toBe(true);
    expect(seedB).toContain('on conflict (level, order_index) do nothing');
  });

  it('every lesson passes the lesson-player validation', () => {
    for (const row of rowsB) expect(row.content, `${row.order} ${row.title}`).not.toBeNull();
  });

  it('keeps reading (audio-evaluated) lessons at or under one third', () => {
    const reading = rowsB.filter((row) => row.kind === 'reading').length;
    expect(reading).toBeGreaterThan(0);
    expect(reading / rowsB.length).toBeLessThanOrEqual(1 / 3);
  });

  it('every introduced form is read the way its harakat says', () => {
    const items = rowsB.flatMap((row) => (row.content?.kind === 'letter' ? row.content.letters : []));
    expect(items.length).toBeGreaterThanOrEqual(20);
    for (const item of items) expect(item.sound, `${item.name} ${item.voweled}`).toBe(transliterate(item.voweled));
  });

  it('every reading passage uses only fathah, kasrah and dhammah on known letters', () => {
    for (const row of rowsB) if (row.content?.kind === 'reading') expect(() => transliterate(row.content!.kind === 'reading' ? row.content.text : '')).not.toThrow();
  });

  it('drill answer keys match the derived reading, and no other option is also right', () => {
    let checked = 0;
    for (const row of rowsB) {
      if (row.content?.kind !== 'drill') continue;
      for (const q of row.content.questions) {
        const where = `lesson ${row.order}: ${q.prompt} ${q.display ?? ''}`;
        const correct = q.options[q.answer];
        const others = q.options.filter((_, i) => i !== q.answer);
        const said = /^Mana yang dibaca "(.+)"\?$/.exec(q.prompt)?.[1];
        if (q.prompt === 'Bagaimana membacanya?' && q.display) {
          const reading = transliterate(q.display);
          expect(correct, where).toBe(reading);
          expect(others, where).not.toContain(reading);
          checked++;
        } else if (said) {
          expect(transliterate(correct), where).toBe(said);
          for (const other of others) expect(transliterate(other), where).not.toBe(said);
          checked++;
        } else if (q.prompt === 'Huruf pertama kata ini?' && q.display) {
          expect(correct, where).toBe(firstLetter(q.display));
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(30);
  });
});
