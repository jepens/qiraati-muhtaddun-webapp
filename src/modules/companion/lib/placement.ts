import type { Level, PlacementAnswers } from '../types';

export interface PlacementQuestion {
  id: keyof PlacementAnswers;
  title: string;
  /** Arabic sample shown with the question, so "huruf berharakat" is not just a term. */
  sample?: string;
  options: { value: string; label: string }[];
}

// One question per skill, from the most basic up. The order matters: decideLevel() reads them
// the same way.
export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 'letters',
    title: 'Apakah Anda sudah mengenal huruf hijaiyah?',
    sample: 'ا ب ت ث ج ح خ',
    options: [
      { value: 'none', label: 'Belum, atau baru sebagian kecil' },
      { value: 'some', label: 'Sebagian besar sudah, tapi masih sering lupa' },
      { value: 'all', label: 'Sudah, saya mengenal semuanya' },
    ],
  },
  {
    id: 'harakat',
    title: 'Bisakah Anda membaca huruf berharakat dan menyambungnya menjadi kata?',
    sample: 'بَ بِ بُ · كَتَبَ',
    options: [
      { value: 'cannot', label: 'Belum bisa' },
      { value: 'slow', label: 'Bisa, tapi pelan, huruf demi huruf' },
      { value: 'fluent', label: 'Bisa membaca kata utuh dengan lancar' },
    ],
  },
  {
    id: 'quran',
    title: "Bagaimana bacaan Al-Qur'an Anda saat ini?",
    options: [
      { value: 'never', label: 'Belum pernah membaca langsung dari mushaf' },
      { value: 'halting', label: 'Bisa, tapi masih terbata-bata' },
      { value: 'fluent', label: 'Sudah lancar, ingin memperbaiki makhraj dan tajwid' },
    ],
  },
];

export const LEVEL_INFO: Record<Level, { title: string; description: string }> = {
  A: {
    title: 'Mengenal huruf',
    description: 'Mulai dari mengenal huruf hijaiyah satu per satu: bentuk dan bunyinya.',
  },
  B: {
    title: 'Huruf berharakat',
    description: 'Membaca huruf dengan fathah, kasrah dan dhammah, lalu menyambungnya menjadi kata.',
  },
  C: {
    title: 'Membaca kata dan ayat',
    description: 'Melancarkan bacaan kata dan ayat pendek, sambil mengenal tanda panjang-pendek.',
  },
  D: {
    title: 'Tahsin',
    description: 'Merapikan makhraj dan tajwid supaya bacaan makin tepat dan indah.',
  },
};

/**
 * The level is set by the first skill the learner does not have yet. Contradicting answers
 * (say, "belum kenal huruf" but "sudah lancar") resolve to the lower level: starting a little
 * too easy costs a few quick lessons, starting too hard can make a shy beginner give up.
 */
export function decideLevel(answers: PlacementAnswers): Level {
  if (answers.letters !== 'all') return 'A';
  if (answers.harakat !== 'fluent') return 'B';
  if (answers.quran !== 'fluent') return 'C';
  return 'D';
}

/** True when every question has one of its own options as the answer. */
export function isPlacementAnswers(value: unknown): value is PlacementAnswers {
  if (!value || typeof value !== 'object') return false;
  const answers = value as Record<string, unknown>;
  return PLACEMENT_QUESTIONS.every((question) =>
    question.options.some((option) => option.value === answers[question.id])
  );
}
