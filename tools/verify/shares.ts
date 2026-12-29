import type { Check } from './check.ts';
import { checks } from './checks.ts';
import { ON_CHIP } from './test-files.ts';
import { drawnWhere, namesOfTests, photographs, softwareChip, tests, testsWhere } from './tools.ts';

/** What makes a share out of the tests in some folders: whether they draw, and the folders. */
interface OfTests {
  readonly draw: boolean;
  readonly folders: readonly string[];
}

/** The tests that take the longest. What draws runs one file after another, so two machines help it most. */
const LONGEST: Readonly<Record<string, OfTests>> = {
  cook: { draw: false, folders: ['tests/cook/'] },
  brain: { draw: false, folders: ['tests/brain/'] },
  pages: { draw: true, folders: ['tests/look/', 'tests/rig/'] },
  visits: { draw: true, folders: ['tests/omnia/'] },
  engine: { draw: true, folders: ['tests/act/', 'tests/load/', 'tests/run/'] },
  // By the first letters of their names. A file is in the first share that it fits.
  'draw-a-to-f': { draw: true, folders: [...'abcdef'].map((letter) => `tests/draw/${letter}`) },
  'draw-g-to-p': { draw: true, folders: [...'ghijklmnop'].map((letter) => `tests/draw/${letter}`) },
  draw: { draw: true, folders: ['tests/draw/'] },
  pictures: { draw: true, folders: ['tests/'] },
};

/** Whatever no other share has, so nothing that is new can be forgotten. */
const REST = 'rest';

/** The shares of the one command that GitHub runs side by side. Together they are all of it. */
export const SHARES: readonly string[] = [...Object.keys(LONGEST), REST];

/** The share that a file of tests is in. */
export function shareOf(path: string): string {
  const own = Object.entries(LONGEST).find(([, { draw, folders }]) => {
    return path.endsWith(ON_CHIP) === draw && folders.some((folder) => path.startsWith(folder));
  });
  return own?.[0] ?? REST;
}

export function checksOf(share: string): readonly Check[] {
  const isOwn = (path: string) => shareOf(path) === share;
  if (share === 'pictures') return [drawnWhere(isOwn), photographs];
  if (LONGEST[share]?.draw) return [drawnWhere(isOwn)];
  if (share !== REST) return [testsWhere(isOwn)];
  const withTests: readonly Check[] = [tests, softwareChip, photographs];
  return [...checks.filter((check) => !withTests.includes(check)), namesOfTests, testsWhere(isOwn)];
}
