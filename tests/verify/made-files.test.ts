import { expect, test } from 'vitest';
import { gates, limits } from '../../tools/verify/made-files.ts';
import { type Reading, readSentence, withoutNumbers } from '../../tools/verify/readings.ts';
import { here, holding } from './repositories.ts';

const LIMITS = 'docs/limits.md';
const LIMITS_FILE = 'limits/limits.json';
const GATES = 'docs/gates.md';
const GATES_FILE = 'tests/gates.json';

const held = Object.fromEntries(
  [LIMITS, LIMITS_FILE, GATES, GATES_FILE].map((path) => [path, here.text(path)]),
);

/** The faults that both checks find when one passage of a page or of a file is changed. */
async function faultsAfter(path: string, passage: string | RegExp, planted: string): Promise<string[]> {
  const text = here.text(path);
  const changed = text.replace(passage, planted);
  if (changed === text) throw new Error(`${path} does not say "${passage}".`);
  const repository = holding({ ...held, [path]: changed });
  return [...(await limits.run(repository)).faults, ...(await gates.run(repository)).faults];
}

test.for<[string, string, string | RegExp, string, string]>([
  [
    'a number on the page',
    LIMITS,
    '| 20 ms or less, for 99% |',
    '| 25 ms or less, for 99% |',
    'time.interval.atMostMs: docs/limits.md says 25, and limits/limits.json says 20.',
  ],
  [
    'a number in the file',
    LIMITS_FILE,
    '"picturesPerSecond": 60',
    '"picturesPerSecond": 50',
    'time.journeys.picturesPerSecond: docs/limits.md says 60, and limits/limits.json says 50.',
  ],
  [
    'a number that is written as a word',
    LIMITS,
    'Up to four times its own size',
    'Up to six times its own size',
    'pictures.stretch.upToTimes: docs/limits.md says 6, and limits/limits.json says 4.',
  ],
  [
    'how a limit is measured',
    LIMITS,
    'In the worker, on a warm view',
    'In the worker, on any view',
    'time.brain.howItIsMeasured: docs/limits.md says "In the worker, on any view", and limits/limits.json says "In the worker, on a warm view".',
  ],
  [
    'a pass mark',
    GATES,
    'No tile is stretched beyond four times its size',
    'No tile is stretched beyond eight times its size',
    '3.stretchTimes: docs/gates.md says 8, and tests/gates.json says 4.',
  ],
  [
    'the point at which a gate must first pass',
    GATES_FILE,
    '"firstMustPass": "Milestone 2"',
    '"firstMustPass": "Milestone 5"',
    '21.firstMustPass: docs/gates.md says "Milestone 2", and tests/gates.json says "Milestone 5".',
  ],
])('a change to %s is told with both of its values', async ([, path, passage, planted, fault]) => {
  const faults = await faultsAfter(path, passage, planted);
  expect(faults).toContain(fault);
  expect(faults.at(-1)).toMatch(/is the authority\..* changes only by a decision note\.$/);
});

test.for<[string, string, string | RegExp, string, RegExp]>([
  [
    'a limit in another unit',
    LIMITS,
    '| Held on the chip | 512 MiB |',
    '| Held on the chip | 512 MB |',
    /^docs\/limits\.md:\d+ should say "# MiB" once, with a number for each #\. It does so 0 times\./,
  ],
  [
    'a limit under a new name',
    LIMITS,
    '| The longest gap |',
    '| The worst gap |',
    /^docs\/limits\.md:\d+ has the limit "The worst gap", which has no name in code\./,
  ],
  [
    'a limit that is gone',
    LIMITS,
    /\| The longest gap \|.*\n/,
    '',
    /^docs\/limits\.md has lost the limit "Time \| The longest gap"\./,
  ],
  [
    'a second number in a limit',
    LIMITS,
    '| The brain, for one picture | 2 ms |',
    '| The brain, for one picture | 2 ms, or 5 ms after a jump |',
    /^docs\/limits\.md:\d+ holds the number 5, which has no name in code\./,
  ],
  [
    'a number in a gate that had none',
    GATES,
    'No picture is late because something was waited for',
    'At most 3 pictures are late because something was waited for',
    /^docs\/gates\.md:\d+ Gate 9 holds the number 3, which has no name in code\./,
  ],
  ['a gate that is gone', GATES, /\| 4 \|.*\n/, '', /^docs\/gates\.md has lost gate 4\./],
])('the checks refuse %s', async ([, path, passage, planted, fault]) => {
  expect(await faultsAfter(path, passage, planted)).toContainEqual(expect.stringMatching(fault));
});

test('a file that is missing is asked for', async () => {
  const { [LIMITS_FILE]: _, ...rest } = held;
  expect((await limits.run(holding(rest))).faults).toEqual([
    'limits/limits.json is missing. Run `npm run tables`.',
  ]);
});

test.for<[string, Reading, Record<string, number | number[]>]>([
  ['20 ms or less, for 99%', { '# ms or less, for #%': ['ms', 'percent'] }, { ms: 20, percent: 99 }],
  ['Two from the root', { '# from the root': 'requests' }, { requests: 2 }],
  ['within half a second', { 'within # second': 'seconds' }, { seconds: 0.5 }],
  ['over a quarter of the picture', { 'over a # of the picture': 'share' }, { share: 0.25 }],
  ['1,000 views, 0.25 pixel', { '# views': 'views', '# pixel': 'pixels' }, { views: 1000, pixels: 0.25 }],
  ['at 32, 128 and 256 pixels', { 'at #, # and # pixels': 'widths' }, { widths: [32, 128, 256] }],
  [
    'In flight: 32, Light: 40',
    { 'Light: #': 'light', 'In flight: #': 'inFlight' },
    { light: 40, inFlight: 32 },
  ],
  ['At most 40 names in milestone 1', { 'At most #': 'names' }, { names: 40 }],
])('numbers are read from: %s', ([words, reading, numbers]) => {
  expect(readSentence(words, reading)).toEqual({ value: { words, ...numbers }, faults: [] });
});

test('words that stand twice are refused, because either could be meant', () => {
  const { faults } = readSentence('2 ms here, and 3 ms there', { '# ms': 'ms' });
  expect(faults[0]).toBe('should say "# ms" once, with a number for each #. It does so 2 times.');
});

test('a row is known by its words, whatever its numbers', () => {
  expect(withoutNumbers('At 1280 x 720, for 99.9% of 10,000 views')).toBe('At # x #, for #% of # views');
  expect(withoutNumbers('Names drawn in milestone 1, by gate 20')).toBe(
    'Names drawn in milestone 1, by gate 20',
  );
});
