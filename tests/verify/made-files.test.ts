import { expect, test } from 'vitest';
import limitsNow from '../../limits/limits.json' with { type: 'json' };
import { gates, limits } from '../../tools/verify/made-files.ts';
import { type Reading, readSentence, withoutNumbers } from '../../tools/verify/readings.ts';
import gatesNow from '../gates.json' with { type: 'json' };
import { here, holding } from './repositories.ts';

/*
 * The pages change, and these tests hold whatever they say. So each finds a number by the words round it, and takes the
 * number itself from the file.
 */

const LIMITS = 'docs/limits.md';
const LIMITS_FILE = 'limits/limits.json';
const GATES = 'docs/gates.md';
const GATES_FILE = 'tests/gates.json';

const held = Object.fromEntries(
  [LIMITS, LIMITS_FILE, GATES, GATES_FILE, 'docs/design.md'].map((path) => [path, here.text(path)]),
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
    /(?<=\| From one picture to the next \| )\d+(?= ms)/,
    '9999',
    `time.interval.atMostMs: docs/limits.md says 9999, and limits/limits.json says ${limitsNow.time.interval.atMostMs}.`,
  ],
  [
    'a number in the file',
    LIMITS_FILE,
    /(?<="picturesPerSecond": )\d+/,
    '9999',
    `time.journeys.picturesPerSecond: docs/limits.md says ${limitsNow.time.journeys.picturesPerSecond}, and limits/limits.json says 9999.`,
  ],
  [
    'a number that is written as a word',
    LIMITS,
    /(?<=Up to )\w+(?= times its own size)/,
    'one',
    `pictures.stretch.upToTimes: docs/limits.md says 1, and limits/limits.json says ${limitsNow.pictures.stretch.upToTimes}.`,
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
    /(?<=No tile is stretched beyond )\w+(?= times its size)/,
    'one',
    `3.stretchTimes: docs/gates.md says 1, and tests/gates.json says ${gatesNow[3].stretchTimes}.`,
  ],
  [
    'the point at which a gate must first pass',
    GATES_FILE,
    /(?<="firstMustPass": )".*"/,
    '"Never"',
    `1.firstMustPass: docs/gates.md says "${gatesNow[1].firstMustPass}", and tests/gates.json says "Never".`,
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
    /(?<=\| Held on the chip \| \d+ )MiB/,
    'MB',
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
    /(?<=\| The brain, for one picture \| \d+ ms)/,
    ', or 9999 ms after a jump',
    /^docs\/limits\.md:\d+ holds the number 9999, which has no name in code\./,
  ],
  [
    'a number in a gate that had none',
    GATES,
    'No picture is late because something was waited for',
    'At most 3 pictures are late because something was waited for',
    /^docs\/gates\.md:\d+ Gate 9 holds the number 3, which has no name in code\./,
  ],
  [
    'a gate that is gone',
    GATES,
    /^\| 4 \|.*\n/m,
    '',
    /^docs\/design\.md has promise 4, and docs\/gates\.md has no gate for it\.$/,
  ],
  [
    'a gate that is there twice',
    GATES,
    /^\| 4 \|.*\n/m,
    '$&$&',
    /^docs\/gates\.md:\d+ has gate 4 for the second time\./,
  ],
  [
    'a gate under a number that no promise has',
    GATES,
    /^\| 9 \|/m,
    '| 99 |',
    /^docs\/gates\.md has gate 99, and docs\/design\.md has no such promise\.$/,
  ],
])('the checks refuse %s', async ([, path, passage, planted, fault]) => {
  expect(await faultsAfter(path, passage, planted)).toContainEqual(expect.stringMatching(fault));
});

test('a gate that is gone from its page and from the file alike is asked for', async () => {
  const last = Object.keys(gatesNow).at(-1) ?? '';
  const page = here.text(GATES).replace(new RegExp(`^\\| ${last} \\|.*\\n`, 'm'), '');
  const { faults } = await gates.run(
    holding({ ...held, [GATES]: page, [GATES_FILE]: JSON.stringify({ ...gatesNow, [last]: undefined }) }),
  );
  expect(faults).toEqual([`docs/design.md has promise ${last}, and docs/gates.md has no gate for it.`]);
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
