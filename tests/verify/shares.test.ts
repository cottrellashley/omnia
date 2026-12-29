import { expect, test } from 'vitest';
import { parse } from 'yaml';
import { checks } from '../../tools/verify/checks.ts';
import { BY_THEIR_TESTS, isLeftToMain, LEFT_TO_MAIN } from '../../tools/verify/left-to-main.ts';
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
  ['tests/draw/by-date.chip.test.ts', 'draw-a-to-f'],
  ['tests/draw/looks.chip.test.ts', 'draw-g-to-p'],
  ['tests/draw/sky.chip.test.ts', 'draw'],
  ['tests/a-new-folder/thing.chip.test.ts', 'pictures'],
] as const)('%s is in the share "%s"', ([path, share]) => {
  expect(shareOf(path)).toBe(share);
});

test('every machine of GitHub asks first whether its share is left to main', () => {
  const { jobs } = parse(here.text('.github/workflows/verify.yml'));
  expect(Object.keys(jobs)).toEqual(['verify', 'cook-elsewhere']);
  for (const [name, { steps }] of Object.entries<{ steps: Step[] }>(jobs)) {
    const asks = steps.findIndex(({ id }) => id === 'share');
    expect(steps[asks]?.run).toMatch(/^node tools\/verify\/touched\.ts .+ >> "\$GITHUB_OUTPUT"$/);
    expect(steps[asks]?.run).toContain(name === 'verify' ? 'matrix.share' : name);
    expect(steps[0]?.with?.['fetch-depth']).toBe(2);
    // Nothing is run before that, and nothing after it without the answer.
    expect(steps.slice(0, asks).some(({ run }) => run)).toBe(false);
    for (const step of steps.slice(asks + 1)) {
      expect(step.if).toMatch(step.run ? /^steps\.share\.outputs\.left == 'no'$/ : /^failure\(\) && /);
    }
  }
});

/* The connection to the repository can stand still for good. A share would wait for it until its own time is over. */
test.for(['verify', 'published'])(
  'each machine of "%s" fetches the repository a second time if need be',
  (name) => {
    const { jobs } = parse(here.text(`.github/workflows/${name}.yml`));
    for (const { steps } of Object.values<{ steps: Step[] }>(jobs)) {
      const [first, second] = steps as [Step, Step];
      expect(first.uses).toMatch(/^actions\/checkout@/);
      expect(first).toMatchObject({ id: 'fetched', 'timeout-minutes': 2, 'continue-on-error': true });
      expect(second.if).toBe("steps.fetched.outcome != 'success'");
      expect([second.uses, second.with]).toEqual([first.uses, first.with]);
    }
  },
);

test('every test that holds the names of pages runs on the other sort of processor as well', () => {
  const { jobs } = parse(here.text('.github/workflows/verify.yml'));
  const [run = ''] = (jobs['cook-elsewhere'].steps as Step[]).flatMap(({ run }) =>
    run?.startsWith('npm test') ? [run] : [],
  );
  const [, ...asked] = run.split(' -- ')[1]?.split(' ') ?? [];
  const holdNames = here.files.filter((path) => {
    return path.startsWith('tests/cook/') && here.text(path).includes('toMatchFileSnapshot(');
  });
  expect(asked.sort()).toEqual(holdNames);
  expect(holdNames.length).toBeGreaterThan(1);
});

interface Step {
  readonly id?: string;
  readonly if?: string;
  readonly run?: string;
  readonly uses?: string;
  readonly with?: Readonly<Record<string, unknown>>;
}

test('what is left to main is a share, and all that brings it back is there', () => {
  for (const share of Object.keys(BY_THEIR_TESTS)) {
    expect(SHARES).toContain(share);
    expect(Object.keys(LEFT_TO_MAIN)).not.toContain(share);
  }
  for (const [share, starts] of Object.entries(LEFT_TO_MAIN)) {
    expect([...SHARES, 'cook-elsewhere']).toContain(share);
    for (const start of starts)
      expect(
        here.files.some((path) => path.startsWith(start)),
        start,
      ).toBe(true);
  }
});

test.for([
  ['visits', ['engine/draw/draw.ts', 'content/cosmos/universe.yaml', 'docs/design.md'], true],
  ['visits', ['engine/draw/draw.ts', 'apps/omnia/page.ts'], false],
  ['visits', ['package-lock.json'], false],
  ['cook-elsewhere', ['engine/run/held.ts', 'kit/looks/looks.ts'], true],
  ['cook-elsewhere', ['contract/pages.ts'], false],
  ['brain', ['docs/design.md', 'engine/draw/draw.ts', 'content/cosmos/universe.yaml'], true],
  ['brain', ['docs/design.md', 'engine/brain/plan.ts'], false],
  ['brain', ['tests/worlds/one/release.yaml'], false],
  ['brain', ['.github/workflows/verify.yml'], false],
  ['cook', ['engine/draw/draw.ts'], true],
  ['cook', ['cook/block.ts'], false],
  ['draw', ['content/cosmos/universe.yaml'], true],
  ['draw', ['engine/draw/draw.ts'], false],
  ['draw-a-to-f', ['engine/draw/draw.ts'], false],
  ['draw-g-to-p', ['engine/draw/draw.ts'], false],
  ['rest', ['docs/design.md'], false],
] as const)(
  'the share "%s" of a pull request that changes %j is left to main: %s',
  ([share, changed, isLeft]) => {
    for (const path of changed) expect(here.files, path).toContain(path);
    expect(isLeftToMain(share, changed, here)).toBe(isLeft);
  },
);
