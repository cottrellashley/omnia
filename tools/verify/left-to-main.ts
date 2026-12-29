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

/** What all of the checks rest on. */
const UNDER_ALL = [
  '.github/',
  'package-lock.json',
  'package.json',
  'tools/browser/',
  'tools/verify/left-to-main.ts',
  'tools/verify/shares.ts',
  'tools/verify/tools.ts',
  'tools/verify/touched.ts',
];

/** Whether a pull request that changes these files leaves a share to `main`. */
export function isLeftToMain(share: string, changed: readonly string[]): boolean {
  const own = LEFT_TO_MAIN[share];
  if (!own) return false;
  return !changed.some((path) => [...UNDER_ALL, ...own].some((start) => path.startsWith(start)));
}
