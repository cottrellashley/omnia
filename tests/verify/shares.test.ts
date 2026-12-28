import { expect, test } from 'vitest';
import { parse } from 'yaml';
import { checks } from '../../tools/verify/checks.ts';
import { checksOf, SHARES, shareOf } from '../../tools/verify/shares.ts';
import { A_TEST } from '../../tools/verify/test-files.ts';
import { here } from './repositories.ts';

/* GitHub runs the one command in shares, each on a machine of its own. Nothing may fall between two of them. */

test('GitHub runs every share, and no other', () => {
  const { jobs } = parse(here.text('.github/workflows/verify.yml'));
  expect(jobs.verify.strategy.matrix.share).toEqual(SHARES);
});

test('every check of the one command is in a share', () => {
  const shared = SHARES.flatMap(checksOf).map(({ name }) => name);
  for (const { name } of checks) expect(shared).toContain(name);
});

test('every share has files of tests, and every file is in one', () => {
  const files = here.files.filter((path) => A_TEST.test(path));
  expect([...new Set(files.map(shareOf))].sort()).toEqual([...SHARES].sort());
});

test.for([
  ['tests/cook/record.test.ts', 'cook'],
  ['tests/brain/speed.test.ts', 'brain'],
  ['tests/brainstorm.test.ts', 'rest'],
  ['tests/a-new-folder/thing.test.ts', 'rest'],
  ['tests/rig/rig.chip.test.ts', 'pages'],
  ['tests/rig/site.test.ts', 'rest'],
  ['tests/omnia/omnia.chip.test.ts', 'visits'],
  ['tests/run/wire.chip.test.ts', 'engine'],
  ['tests/draw/sky.chip.test.ts', 'draw'],
  ['tests/a-new-folder/thing.chip.test.ts', 'pictures'],
] as const)('%s is in the share "%s"', ([path, share]) => {
  expect(shareOf(path)).toBe(share);
});
