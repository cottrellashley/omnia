import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  type Judged,
  journeysIn,
  judgeJourney,
  judgeLoss,
  judgeTrials,
  type Verdict,
  whyNoMeasure,
} from '../../apps/rig/judge.ts';
import { type JourneyRead, type Numbers, textOf } from '../../apps/rig/numbers.ts';
import { TRIALS } from '../../apps/rig/trials/trial.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { accountOf } from '../../tools/numbers/account.ts';
import { all, GOOD_RUN, withRide, withTrial } from './made-up-run.ts';

const JOURNEY = 'over the plain field';

function verdictsOn(numbers: Numbers): Verdict[] {
  return [
    ...judgeTrials(numbers),
    ...journeysIn(numbers).flatMap((journey) => judgeJourney(numbers, journey)),
    judgeLoss(numbers),
  ];
}

/** Each verdict that is not "held", by what it is about and the thread. */
function notHeld(numbers: Numbers): Record<string, Judged> {
  return Object.fromEntries(
    verdictsOn(numbers).flatMap(({ what, limit, from }) =>
      Object.entries(from)
        .filter(([, { said }]) => said !== 'held')
        .map(([thread, judged]) => [`${what} (${limit}), ${thread}`, judged]),
    ),
  );
}

test('a good run holds every limit, from both threads', () => {
  expect(whyNoMeasure(GOOD_RUN)).toEqual([]);
  expect(verdictsOn(GOOD_RUN)).toHaveLength(TRIALS.length + 7 + 1);
  expect(notHeld(GOOD_RUN)).toEqual({});
});

describe.for(TRIALS)('the trial %s', (name) => {
  const { trial, theNumber, atMostMs, forPercent } = limits.trials[name];
  // No screen refreshes at exactly 60, so the time between two pictures has a little room.
  const most = name === 'held' ? 1.01 * atMostMs : atMostMs;

  test.for(['worker', 'page'] as const)('holds at its number, and is missed just beyond it: %s', (thread) => {
    expect(notHeld(withTrial(name, thread, all(most)))).toEqual({});
    const beyond = most + 0.001;
    expect(notHeld(withTrial(name, thread, all(beyond)))).toEqual({
      [`${trial} (${theNumber}), ${thread}`]: { read: beyond, said: 'missed' },
    });
  });

  test('is held against as many of its readings as its limit says', () => {
    // The slowest readings are far beyond the number. They count only where the number is for all of them.
    const some = { ...all(most), p99: 10 * most, most: 20 * most };
    const missed = Object.values(notHeld(withTrial(name, 'worker', some)));
    expect(missed).toEqual(forPercent === 100 ? [{ read: 20 * most, said: 'missed' }] : []);
  });

  test('that gave no number is held by nothing', () => {
    expect(notHeld(withTrial(name, 'worker', undefined))).toEqual({
      [`${trial} (${theNumber}), worker`]: { said: 'not measured' },
    });
    const { trials } = GOOD_RUN;
    const without = { ...GOOD_RUN, trials: trials.filter(({ trial }) => trial !== name) };
    expect(Object.values(notHeld(without))).toEqual([{ said: 'not measured' }, { said: 'not measured' }]);
  });
});

describe('a journey', () => {
  const { time, memory } = limits;
  const gap = (ms: number, cause: 'engine' | 'system') => ({ at: 3, ms, cause, doing: {} });

  test.for<{ what: string; held: Partial<JourneyRead>; missed: Partial<JourneyRead>; read: number }>([
    { what: time.onTime.limit, held: { punctual: 99 }, missed: { punctual: 98.99 }, read: 98.99 },
    {
      what: time.interval.limit,
      held: { interval: { ...all(20.2), most: 90 } },
      missed: { interval: { ...all(16.7), p99: 20.21 } },
      read: 20.21,
    },
    {
      what: time.longestGap.limit,
      held: { gaps: [gap(33.7, 'engine'), gap(900, 'system')] },
      missed: { gaps: [gap(33.8, 'engine'), gap(33.4, 'engine')] },
      read: 33.8,
    },
    {
      what: time.answer.limit,
      held: { answer: { ...all(50), p99: 90 } },
      missed: { answer: { ...all(20), p95: 50.1 } },
      read: 50.1,
    },
    {
      what: time.chip.limit,
      held: { needed: { ...all(13.5), p99: 16, most: 40 } },
      missed: { needed: { ...all(13), p95: 13.6 } },
      read: 13.6,
    },
    {
      what: time.chip.limit,
      // A chip that has slowed itself down takes longer than it needs, and that is no fault of the engine.
      held: { needed: { ...all(13.5), p99: 16 }, chip: all(16.5) },
      missed: { needed: { ...all(13), p99: 16.1 }, chip: all(16.5) },
      read: 16.1,
    },
    { what: memory.chip.limit, held: { held: 512 }, missed: { held: 512.1 }, read: 512.1 },
  ])('is held against each of its limits: $what, $read', ({ what, held, missed, read }) => {
    expect(notHeld(withRide('worker', held))).toEqual({});
    const beyond = Object.entries(notHeld(withRide('worker', missed)));
    expect(beyond).toEqual([[expect.stringMatching(/^.* \(.*\), worker$/), { read, said: 'missed' }]]);
    expect(beyond[0]?.[0].startsWith(what)).toBe(true);
  });

  test('is told by its name, and each one apart', () => {
    const [ride] = GOOD_RUN.journeys;
    if (ride === undefined) throw new Error('The made-up run has lost its journeys.');
    const town = { ...ride, journey: 'to a town', punctual: 50 };
    const numbers = { ...GOOD_RUN, journeys: [...GOOD_RUN.journeys, town] };
    expect(journeysIn(numbers)).toEqual([JOURNEY, 'to a town']);
    expect(judgeJourney(numbers, JOURNEY)[0]?.from.worker.said).toBe('held');
    expect(judgeJourney(numbers, 'to a town')[0]?.from).toEqual({
      worker: { read: 50, said: 'missed' },
      page: { said: 'not measured' },
    });
  });
});

test('a lost chip that comes back too late is missed', () => {
  const lost = (ms: number) => ({ ...GOOD_RUN, lost: [{ thread: 'worker' as const, ms }] });
  expect(judgeLoss(lost(3000)).from.worker).toEqual({ read: 3, said: 'held' });
  expect(judgeLoss(lost(3001)).from.worker).toEqual({ read: 3.001, said: 'missed' });
  expect(judgeLoss(lost(3000)).from.page).toEqual({ said: 'not measured' });
});

describe('without a timer on the chip', () => {
  const { journeys, trials } = GOOD_RUN;
  const blind: Numbers = {
    ...GOOD_RUN,
    chip: { ...GOOD_RUN.chip, timer: false },
    trials: trials.map(({ ms, ...one }) => {
      return ['filling', 'copies', 'gas', 'heights'].includes(one.trial) || !ms ? one : { ...one, ms };
    }),
    journeys: journeys.map(({ chip: _, needed: __, ...ride }) => ({ ...ride, passes: {} })),
  };

  test('what only the timer can tell is said to be not offered, and everything else is held', () => {
    const said = Object.entries(notHeld(blind));
    expect(said).toHaveLength(2 * (4 + 2));
    for (const [what, judged] of said) expect(judged, what).toEqual({ said: 'not offered' });
  });

  test('the account names what could not be told, and is no failure', () => {
    const { lines, isGood } = accountOf(blind);
    expect(isGood).toBe(true);
    expect(lines).toContain(
      'This browser has no timer on the chip to tell of: Filling pixels; Drawing many copies; Reading bricks of ' +
        'gas; Reading heights; Chip work for one picture, at 1280 x 720.',
    );
  });
});

describe('the account of a run', () => {
  const missing = withTrial('gas', 'worker', all(5.6));
  const soft: Numbers = { ...GOOD_RUN, chip: { ...GOOD_RUN.chip, software: true } };

  test('of a good run says so', () => {
    const { lines, isGood } = accountOf(GOOD_RUN);
    expect(isGood).toBe(true);
    expect(lines.at(-1)).toBe('Every limit that this browser can tell of is held from a worker.');
    expect(lines).toContain('Chip     apple, metal-3');
    expect(lines.filter((line) => /MISSED|NOT COUNT|WITHOUT/.test(line))).toEqual([]);
  });

  test('names the limit that is missed from a worker', () => {
    const { lines, isGood } = accountOf(missing);
    expect(isGood).toBe(false);
    expect(lines.at(-1)).toBe(
      'MISSED from a worker: Reading bricks of gas. docs/limits.md says what the design does then.',
    );
    expect(lines.find((line) => line.startsWith('Reading bricks of gas'))).toMatch(
      /^Reading bricks of gas +5\.5 ms or less, for 95% +5\.60 ms, missed +2\.75 ms, held$/,
    );
  });

  test('is no worse for what only the page misses, because the engine draws from a worker', () => {
    const { lines, isGood } = accountOf(withTrial('held', 'page', all(1000)));
    expect(isGood).toBe(true);
    expect(lines.find((line) => line.startsWith('Drawing while the page is held'))).toMatch(
      /16\.70 ms, held +1000\.0 ms, missed$/,
    );
  });

  test('names what has no number, and why', () => {
    const { lines, isGood } = accountOf({
      ...withTrial('gas', 'worker', undefined),
      troubles: ['Reading bricks of gas, drawn from a worker: The chip was lost.'],
    });
    expect(isGood).toBe(false);
    expect(lines).toContain('Reading bricks of gas, drawn from a worker: The chip was lost.');
    expect(lines.at(-1)).toBe('WITHOUT A NUMBER from a worker: Reading bricks of gas.');
  });

  test('says loudly and first that numbers from a software chip do not count', () => {
    const { lines, isGood } = accountOf(soft);
    expect(isGood).toBe(false);
    expect(lines.slice(0, 2)).toEqual([
      'THESE NUMBERS DO NOT COUNT.',
      'This ran on a software chip, so its numbers say nothing of any laptop.',
    ]);
    expect(lines.join('\n')).not.toMatch(/, held|, missed/);
  });

  describe('from the command', () => {
    let folder: string;
    beforeAll(() => {
      folder = mkdtempSync(join(tmpdir(), 'omnia-numbers-'));
    });
    afterAll(() => rmSync(folder, { recursive: true, force: true }));

    /** Runs `npm run numbers` on a file, from the folder that the file is in. */
    function command(...files: string[]) {
      const tool = resolve(import.meta.dirname, '../../tools/numbers/numbers.ts');
      const { status, stdout, stderr } = spawnSync(process.execPath, [tool, ...files], {
        env: { ...process.env, INIT_CWD: folder },
        encoding: 'utf8',
      });
      return { status, said: stdout, wrong: stderr };
    }

    test.for([
      { what: 'passes a good run', numbers: GOOD_RUN, status: 0, says: /is held from a worker\.\n$/ },
      { what: 'fails a run that misses a limit', numbers: missing, status: 1, says: /MISSED from a worker/ },
      {
        what: 'fails a run on a software chip',
        numbers: soft,
        status: 1,
        says: /^THESE NUMBERS DO NOT COUNT/,
      },
    ])('$what', ({ numbers, status, says }) => {
      writeFileSync(join(folder, 'run.json'), textOf(numbers));
      const ran = command('run.json');
      expect(ran.status).toBe(status);
      expect(ran.said).toMatch(says);
    });

    test('says what is wrong with a file that it cannot read, and with no file at all', () => {
      writeFileSync(join(folder, 'other.json'), '{ "format": "omnia rig", "version": 0 }');
      expect(command('other.json')).toMatchObject({
        status: 1,
        wrong: expect.stringMatching(/^other\.json:1: This file is of an older version than 1/),
      });
      expect(command()).toMatchObject({ status: 1, wrong: expect.stringMatching(/^Say which file to read/) });
      expect(command('nowhere.json')).toMatchObject({
        status: 1,
        wrong: 'There is no file nowhere.json.\n',
      });
    });
  });
});
