import type { Repository } from './repository.ts';
import { restsOn } from './rests-on.ts';

/**
 * What GitHub leaves to `main` in a pull request that touches none of these files. Both take long, and neither has found a
 * fault yet that no other share found as well. On `main` everything is done, whatever has changed.
 */
export const LEFT_TO_MAIN: Readonly<Record<string, readonly string[]>> = {
  // The pages as a person gets them. The share "engine" opens the page of Omnia in every pull request.
  visits: [
    'apps/',
    'engine/act/',
    'engine/load/',
    'engine/run/',
    'tests/omnia/',
    'tests/published.ts',
    'tools/build/',
  ],
  // The cook on another sort of processor.
  'cook-elsewhere': ['contract/', 'cook/', 'tests/contract/', 'tests/cook/'],
};

/**
 * The shares that a pull request leaves to `main` where it changes nothing that their tests rest on, and the folder of
 * those tests. They take long, and many a change has nothing to do with them.
 */
export const BY_THEIR_TESTS: Readonly<Record<string, string>> = {
  cook: 'tests/cook/',
  brain: 'tests/brain/',
  'draw-a-to-f': 'tests/draw/',
  'draw-g-to-p': 'tests/draw/',
  draw: 'tests/draw/',
};

/** What all of the checks rest on. */
const UNDER_ALL = [
  '.github/',
  'package-lock.json',
  'package.json',
  'tools/browser/',
  'tools/verify/left-to-main.ts',
  'tools/verify/repository.ts',
  'tools/verify/rests-on.ts',
  'tools/verify/shares.ts',
  'tools/verify/tools.ts',
  'tools/verify/touched.ts',
  'tsconfig.json',
];

/** Whether a pull request that changes these files leaves a share to `main`. */
export function isLeftToMain(share: string, changed: readonly string[], here: Repository): boolean {
  if (changed.some((path) => UNDER_ALL.some((start) => path.startsWith(start)))) return false;
  const own = LEFT_TO_MAIN[share];
  if (own) return !changed.some((path) => own.some((start) => path.startsWith(start)));
  const folder = BY_THEIR_TESTS[share];
  if (!folder) return false;
  const tests = here.files.filter((path) => path.startsWith(folder) && path.endsWith('.test.ts'));
  return !changed.some(restsOn(tests, here));
}
