import { describe, expect, test } from 'vitest';
import { costsOf, viewsOf } from '../../apps/rig/journeys/films.ts';
import { judgeJourney } from '../../apps/rig/judge.ts';
import { type JourneyRead, readNumbers, textOf } from '../../apps/rig/numbers.ts';
import type { Needed } from '../../apps/rig/timing.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { accountOf } from '../../tools/numbers/account.ts';
import { all, FILM, withFilm } from './made-up-run.ts';

/* How the rig reads and judges the two films of the look. That they run is seen in rig.chip.test.ts. */

const PARTS = [
  { shows: 'a zoom', until: 6 },
  { shows: 'a night', until: 12 },
  { shows: 'a wall', until: 15 },
];

describe('the views at which the chip is timed', () => {
  test('lie evenly in each part of a film, and the first few in the middle of each', () => {
    const views = viewsOf(PARTS, 3);
    expect(views.slice(0, 3)).toEqual([3, 9, 13.5]);
    expect(views.toSorted((one, other) => one - other)).toEqual([1, 3, 5, 7, 9, 11, 12.5, 13.5, 14.5]);
    expect(viewsOf(PARTS, 1)).toEqual([3, 9, 13.5]);
  });
});

describe('what a film needs of the chip', () => {
  const shares = { surfaces: ['shadow', 'light'], ink: ['ink'] };
  const at = (view: number, shadow: number, light: number, ink: number): Needed => {
    return { view, whole: shadow + light + ink, passes: { shadow, light, ink } };
  };

  test('is told for each part by the views that lie in it', () => {
    const needed = [at(0, 1, 2, 3), at(1, 2, 2, 4), at(2, 1, 1, 1), at(0, 1, 2, 1), at(1, 3, 3, 4)];
    const { parts } = costsOf({ parts: PARTS }, needed, [3, 9, 13.5]);
    expect(parts?.map(({ shows, needed }) => [shows, needed.count, needed.most])).toEqual([
      ['a zoom', 2, 6],
      ['a night', 2, 10],
      ['a wall', 1, 3],
    ]);
    expect(parts?.[1]?.passes.shadow).toMatchObject({ count: 2, most: 3 });
  });

  test('leaves out the parts that a slow laptop did not get to', () => {
    const { parts, needed } = costsOf({ parts: PARTS }, [at(1, 1, 1, 1)], [3, 9, 13.5]);
    expect(parts?.map(({ shows }) => shows)).toEqual(['a night']);
    expect(needed).toMatchObject({ count: 1, middle: 3 });
  });

  test('is shared out between the surfaces and the ink of the same picture', () => {
    const needed = [at(0, 1, 2, 9), at(1, 4, 5, 1)];
    expect(costsOf({ parts: PARTS, shares }, needed, [3, 9]).shares).toMatchObject({
      surfaces: { count: 2, most: 9 },
      ink: { count: 2, most: 9 },
    });
    expect(costsOf({ parts: PARTS }, needed, [3, 9])).not.toHaveProperty('shares');
  });
});

describe('a film', () => {
  const { surfacesMs, inkMs } = limits.chipShares.townThroughHistory;
  const { strayAtMostPixels, jumpAtMostPixels } = limits.pictures.strokes;
  const saidOf = (other?: Partial<JourneyRead>) => {
    return judgeJourney(withFilm(other), FILM).map(({ what, limit, from }) => ({ what, limit, ...from }));
  };

  test('is written into the file of numbers with its parts, its shares and its strokes', () => {
    const run = withFilm();
    expect(readNumbers(textOf(run))).toEqual({ value: run });
  });

  test('holds every limit from the worker, and is asked for no answer to an input', () => {
    const verdicts = saidOf();
    expect(verdicts.map(({ worker }) => worker.said)).toEqual(verdicts.map(() => 'held'));
    expect(verdicts.map(({ what }) => what)).not.toContain(limits.time.answer.limit);
    expect(accountOf(withFilm()).isGood).toBe(true);
    expect(accountOf(withFilm()).lines.some((line) => line.startsWith(`The journey ${FILM}`))).toBe(true);
  });

  test.for<{ what: string; held: Partial<JourneyRead>; missed: Partial<JourneyRead> }>([
    {
      what: 'the surfaces of a town',
      held: { shares: { surfaces: { ...all(surfacesMs), p99: 9, most: 9 }, ink: all(1) } },
      missed: { shares: { surfaces: { ...all(1), p95: surfacesMs + 0.01 }, ink: all(1) } },
    },
    {
      what: 'the ink of a town',
      held: { shares: { surfaces: all(1), ink: { ...all(inkMs), p99: 9, most: 9 } } },
      missed: { shares: { surfaces: all(1), ink: { ...all(1), p95: inkMs + 0.01 } } },
    },
    {
      what: 'how far strokes stray',
      held: { strokes: { stray: { ...all(strayAtMostPixels), p99: 4, most: 9 }, jump: all(0) } },
      missed: { strokes: { stray: { ...all(0.1), p95: strayAtMostPixels + 0.01 }, jump: all(0) } },
    },
    {
      what: 'how far one stroke jumps',
      held: { strokes: { stray: all(0.1), jump: { ...all(0), most: jumpAtMostPixels } } },
      missed: { strokes: { stray: all(0.1), jump: { ...all(0), most: jumpAtMostPixels + 0.01 } } },
    },
  ])('is held against the limit on $what, and misses it just beyond', ({ held, missed }) => {
    expect(saidOf(held).filter(({ worker }) => worker.said !== 'held')).toEqual([]);
    expect(saidOf(missed).filter(({ worker }) => worker.said === 'missed')).toHaveLength(1);
  });

  test('without a timer on the chip has no cost, and its strokes are judged all the same', () => {
    const run = withFilm();
    const { shares: _, chip: __, needed: ___, ...ride } = run.journeys.at(-1) as JourneyRead;
    const blind = {
      ...run,
      chip: { ...run.chip, timer: false },
      journeys: [{ ...ride, passes: {}, parts: [] }],
    };
    const said = judgeJourney(blind, FILM).map(({ what, from }) => [what, from.worker.said]);
    expect(said.filter(([, words]) => words === 'not offered')).toHaveLength(2);
    expect(said.map(([what]) => what)).not.toContain(limits.time.answer.limit);
    expect(said.filter(([what]) => what === limits.pictures.strokes.limit)).toEqual([
      [limits.pictures.strokes.limit, 'held'],
      [limits.pictures.strokes.limit, 'held'],
    ]);
  });
});
