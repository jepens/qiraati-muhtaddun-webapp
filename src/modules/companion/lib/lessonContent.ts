import type { LessonKind } from '../types';

// The shape of learn_lessons.content for each kind. Content comes from the database and is
// edited by people, so every lesson is checked here before it is shown; a lesson that does
// not pass is reported as unavailable instead of breaking the page.

export interface LetterItem {
  /** The bare letter, e.g. ب */
  char: string;
  /** The letter with fathah as it is read, e.g. بَ */
  voweled: string;
  /** Its Indonesian name, e.g. Ba */
  name: string;
  /** How the voweled form sounds, e.g. ba */
  sound: string;
  /** Where and how it is pronounced (makhraj), in one or two sentences. */
  tip: string;
}

export interface DrillQuestion {
  prompt: string;
  /** Arabic shown large above the options, e.g. the letter being asked about. */
  display?: string;
  options: string[];
  /** Index into options. */
  answer: number;
  /** Shown after answering. */
  explain?: string;
}

export interface ReadingContent {
  intro: string;
  /** Arabic to read aloud. */
  text: string;
  tip?: string;
}

export type LessonContent =
  | { kind: 'letter'; intro: string; letters: LetterItem[] }
  | { kind: 'drill'; intro: string; questions: DrillQuestion[] }
  | ({ kind: 'reading' } & ReadingContent);

const ARABIC = /[؀-ۿ]/;
const LATIN = /[A-Za-z]/;
const ARABIC_LETTER = /^[ء-ي]$/;

export const hasArabic = (text: string): boolean => ARABIC.test(text);

const isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

const isArabicText = (value: unknown, max: number): value is string =>
  isText(value, max) && ARABIC.test(value) && !LATIN.test(value);

const HARAKAT = /[ً-ٰٟ]/g;

/** The voweled form must be the same letter; alif carries its vowel on a hamzah (أَ أُ, or إِ below). */
function voweledMatches(char: string, voweled: string): boolean {
  const base = voweled.replace(HARAKAT, '').charAt(0);
  return base === char || (char === 'ا' && (base === 'أ' || base === 'إ'));
}

function parseLetter(raw: Record<string, unknown>): LessonContent | null {
  const { intro, letters } = raw;
  if (!isText(intro, 600) || !Array.isArray(letters) || letters.length < 1 || letters.length > 8) return null;
  const items: LetterItem[] = [];
  for (const item of letters as Record<string, unknown>[]) {
    if (!item || typeof item !== 'object') return null;
    const { char, voweled, name, sound, tip } = item;
    if (typeof char !== 'string' || !ARABIC_LETTER.test(char)) return null;
    if (!isArabicText(voweled, 10) || !voweledMatches(char, voweled)) return null;
    if (!isText(name, 30) || !isText(sound, 20) || !isText(tip, 300)) return null;
    items.push({ char, voweled, name, sound, tip });
  }
  return { kind: 'letter', intro, letters: items };
}

function parseDrill(raw: Record<string, unknown>): LessonContent | null {
  const { intro, questions } = raw;
  if (!isText(intro, 600) || !Array.isArray(questions) || questions.length < 1 || questions.length > 20) return null;
  const parsed: DrillQuestion[] = [];
  for (const question of questions as Record<string, unknown>[]) {
    if (!question || typeof question !== 'object') return null;
    const { prompt, display, options, answer, explain } = question;
    if (!isText(prompt, 200)) return null;
    if (display !== undefined && !isArabicText(display, 40)) return null;
    if (!Array.isArray(options) || options.length < 2 || options.length > 4) return null;
    if (!options.every((option) => isText(option, 80))) return null;
    if (new Set(options).size !== options.length) return null;
    if (typeof answer !== 'number' || !Number.isInteger(answer) || answer < 0 || answer >= options.length) return null;
    if (explain !== undefined && !isText(explain, 300)) return null;
    parsed.push({ prompt, display, options, answer, explain });
  }
  return { kind: 'drill', intro, questions: parsed };
}

function parseReading(raw: Record<string, unknown>): LessonContent | null {
  const { intro, text, tip } = raw;
  if (!isText(intro, 600) || !isArabicText(text, 2000)) return null;
  if (tip !== undefined && !isText(tip, 300)) return null;
  return { kind: 'reading', intro, text, tip };
}

export function parseLessonContent(kind: LessonKind, raw: unknown): LessonContent | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  switch (kind) {
    case 'letter':
      return parseLetter(record);
    case 'drill':
      return parseDrill(record);
    case 'reading':
      return parseReading(record);
    default:
      return null;
  }
}

export const LESSON_KIND_LABEL: Record<LessonKind, string> = {
  letter: 'Pengenalan',
  drill: 'Latihan',
  reading: 'Membaca',
};
