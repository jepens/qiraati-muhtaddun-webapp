import type { LearnProfile } from '../types';

export const BELAJAR_PATHS = {
  landing: '/belajar',
  placement: '/belajar/penempatan',
  path: '/belajar/jalur',
  progress: '/belajar/kemajuan',
} as const;

/** Where a learner continues: the placement test until it is done, then their learning path. */
export function learnerHome(profile: Pick<LearnProfile, 'level'> | null): string {
  return profile?.level ? BELAJAR_PATHS.path : BELAJAR_PATHS.placement;
}
