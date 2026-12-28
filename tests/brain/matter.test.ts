import { describe, expect, test } from 'vitest';
import type { Pair, Point } from '../../contract/places.ts';
import type { Window } from '../../contract/view.ts';
import type { StepDown, WayDown } from '../../contract/way-down.ts';
import { lampSeen, liesIn, samplesIn, type ViewWithin, wordsIn } from '../../engine/brain/matter.ts';
import { into, lookingFrom } from '../../engine/brain/vectors.ts';
import type { SamplesSeen } from '../../engine/plan/samples.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { exactly, precise } from '../oracles/precise.ts';
import { add, type Vector as Exact } from '../oracles/vectors.ts';
import { eyeFrom, lookedAt, middlesOf, seenAt } from '../oracles/way-down.ts';
import { randomWholes } from '../random.ts';
import { WINDOW } from './views.ts';

/* What a view shows of matter from within: the samples of a way down, from the surface of a wall to the last of them. */

const { opensAtReaches: OPENS, hidesAtReaches: HIDES } = limits.pictures.sample;
/** Between these widths, in reaches of a step, the middle of the picture goes to where the next step lies. */
const SLIDES: Pair = [HIDES, 0.5];

const random = randomWholes(16n);
const share = () => random(0, 1_000_001) / 1_000_000;
const between = (least: number, most: number) => least + (most - least) * share();

/** A way down of some steps. Each is so many times smaller than the one it lies in, and lies anywhere in that. */
function wayOf(steps: number, smaller = () => between(6, 4000)): WayDown {
  let reach = between(1e-3, 0.1);
  const all = Array.from({ length: steps }, (_, at): StepDown => {
    const own = reach;
    reach /= smaller();
    const most = (own - reach) / Math.sqrt(3);
    const next: Point = [between(-most, most), between(-most, most), between(-most, most)];
    return {
      specimen: `block:samples/${at}`,
      names: [],
      shows: 'picture',
      reach: own,
      ...(at === 0 && { top: 0.47 * own }),
      ...(at < steps - 1 && { next }),
      sure: [],
      words: [],
      page: `page-${at}` as StepDown['page'],
      bytes: 1,
    };
  });
  const outside = { wash: '#9e6e5c', rough: 0.9, grains: [] } as const;
  return { state: 'solid', names: [], outside, steps: all };
}

/** A wall that faces south and west, seen as every ground is, with the Sun in the southwest. */
const LIES = liesIn([-0.6, -0.8, 0]);
const GROUND: Pair = [-90, 45];
const OUTSIDE = { side: GROUND, lamp: lampSeen(GROUND, [-142, 36]) };

const [first, last] = [
  (way: WayDown) => way.steps[0] as StepDown,
  (way: WayDown) => way.steps.at(-1) as StepDown,
];

/** Widths from where nothing of a way is seen yet to where its last step fills the picture, evenly by doublings. */
function widthsOf(way: WayDown, aDoubling: number): number[] {
  const [from, to] = [1.2 * OPENS * first(way).reach, 0.3 * last(way).reach];
  const count = Math.ceil(aDoubling * Math.log2(from / to));
  return Array.from({ length: count + 1 }, (_, at) => from * (to / from) ** (at / count));
}

describe('where the samples lie', () => {
  test('is the same to the last digit that counts as in a reckoning with 80 digits', () => {
    for (let round = 0; round < 40; round += 1) {
      const way = wayOf(random(1, 11));
      const side: Pair = [between(-180, 180), between(-90, 90)];
      const { steps } = way;
      const middles = middlesOf(steps);
      for (const width of widthsOf(way, 1)) {
        // Without a surface round them, a visitor sees them from the side that they have turned to.
        const plan = samplesIn(way, { width, side }, WINDOW);
        const middle = lookedAt(steps, width, SLIDES);
        const eye = eyeFrom(side);
        for (const { specimen, at, reach } of plan?.samples ?? []) {
          const nth = steps.findIndex((step) => step.specimen === specimen);
          const next = (steps[nth] as StepDown).next ?? [0, 0, 0];
          const pin = add(
            middles[nth] as Exact,
            next.map((part) => precise(exactly(part))) as unknown as Exact,
          );
          const right = seenAt(pin, middle, eye, width);
          const near = 1e-9 * Math.max(1, reach);
          for (const [way, part] of right.entries())
            expect(Math.abs(part - (at[way] as number))).toBeLessThan(near);
          expect(reach * width).toBeCloseTo((steps[nth] as StepDown).reach, 12);
        }
      }
    }
  });

  test('goes by the way that the surface faces', () => {
    const [along, up, out] = liesIn([-0.6, -0.8, 0]);
    expect([along, up, out]).toEqual([
      [0.8, -0.6, 0],
      [0, 0, 1],
      [-0.6, -0.8, 0],
    ]);
    const [east, north] = liesIn([0, 0, 1]);
    expect([east, north]).toEqual([
      [1, 0, 0],
      [0, 1, 0],
    ]);
    const way = wayOf(1);
    const eye = lookingFrom(GROUND);
    const { samples } = samplesIn(
      way,
      { width: 9 * first(way).reach, side: [10, 20], lies: LIES, outside: OUTSIDE },
      WINDOW,
    ) as SamplesSeen;
    const seen = samples[0]?.axes.map((axis) => [...axis]);
    expect(seen).toEqual(LIES.map((axis) => into(eye, axis)));
  });
});

describe('the way in from a surface', () => {
  const way = wayOf(4);
  const { reach } = first(way);
  const at = (reaches: number, side: Pair = GROUND) => {
    return samplesIn(way, { width: reaches * reach, side, lies: LIES, outside: OUTSIDE }, WINDOW);
  };

  test('begins where nothing of the sample can be told', () => {
    expect(at(OPENS * 1.001)).toBeUndefined();
    const { samples, cut } = at(OPENS * 0.999) as SamplesSeen;
    expect(samples).toHaveLength(1);
    expect(cut?.shows).toBeLessThan(1e-3);
    expect([cut?.rest, cut?.kept]).toEqual([1, 1]);
  });

  test('leaves the sample as it was cut for as long as the surface is lit, whatever side a visitor has turned to', () => {
    for (const reaches of [40, 20, 12, 8, 6, 4.7]) {
      const [one, other] = [at(reaches), at(reaches, [130, -70])] as [SamplesSeen, SamplesSeen];
      expect(one).toEqual(other);
      expect([one.perspective, one.lamp]).toEqual([0, OUTSIDE.lamp]);
      // The middle of its face lies in the middle of the picture, and the plane of the surface goes through it.
      const { middle, out } = one.cut as NonNullable<SamplesSeen['cut']>;
      expect(Math.hypot(...middle)).toBeLessThan(1e-12);
      expect(out).toEqual(into(lookingFrom(GROUND), LIES[2]));
    }
  });

  test('ends with the first sample alone, in a light of its own', () => {
    const [seen, alone] = [OUTSIDE, undefined].map((outside) => {
      const view = {
        width: 1.79 * reach,
        side: [130, -70],
        lies: LIES,
        ...(outside && { outside }),
      } as const;
      return samplesIn(way, view, WINDOW) as SamplesSeen;
    });
    expect(seen).toEqual(alone);
    expect(seen?.cut).toBeUndefined();
  });

  test('lets nobody turn the sample while anything of the surface can be seen round it', () => {
    for (let reaches = 0.99 * OPENS; reaches > 1.8; reaches /= 1.01) {
      const [still, turned] = [at(reaches), at(reaches, [130, -70])] as [SamplesSeen, SamplesSeen];
      const [one, other] = [still, turned].map(({ samples }) => samples[0]?.axes[2] ?? [0, 0, 0]);
      const apart = Math.hypot(...(one ?? []).map((part, way) => part - (other?.[way] ?? 0)));
      expect((still.cut?.rest ?? 0) * apart, `${reaches}`).toBeLessThan(0.03);
    }
  });
});

/** All numbers of a plan in one row, by what they are. */
function numbersOf(seen: SamplesSeen): Map<string, number> {
  const all = new Map<string, number>();
  const note = (name: string, value: unknown) => {
    if (typeof value === 'number') all.set(name, value);
    else if (value && typeof value === 'object')
      for (const [key, held] of Object.entries(value)) note(`${name}.${key}`, held);
  };
  for (const sample of seen.samples) note(sample.specimen, sample);
  note('seen', { ...seen, samples: undefined });
  return all;
}

test('nothing jumps on the way down', () => {
  const window: Window = WINDOW;
  for (let round = 0; round < 6; round += 1) {
    const way = wayOf(random(2, 7));
    const side: Pair = [between(-180, 180), between(-60, 90)];
    const seen = (width: number) =>
      samplesIn(way, { width, side, lies: LIES, outside: OUTSIDE } as ViewWithin, window);
    const widths = widthsOf(way, 200);
    for (const [at, width] of widths.entries()) {
      const [one, other] = [seen(width), seen(widths[at + 1] ?? width)];
      if (!one || !other) continue;
      const after = numbersOf(other);
      for (const [name, value] of numbersOf(one)) {
        const next = after.get(name);
        if (next === undefined) continue;
        // One step is a two hundredth of a doubling. What is far larger than the picture moves by its own size.
        expect(Math.abs(next - value), `${name} at ${width}`).toBeLessThan(
          0.05 * Math.max(1, Math.abs(value)),
        );
      }
      if (other.samples.length > one.samples.length) expect(other.opening?.things ?? 1).toBeLessThan(0.01);
      const isLeft = one.opening && !other.opening;
      if (isLeft) {
        expect(one.opening?.fills).toBeGreaterThan(0.999);
        // This is one step before the end, where what is quite open reaches the corners of the picture.
        expect(0.25 * (one.opening?.radius ?? 0)).toBeGreaterThan(0.99 * Math.hypot(8 / 9, 0.5));
      }
    }
  }
});

test('the words of a sample come once it has opened, each at its place', () => {
  const way = wayOf(1);
  const [step] = way.steps;
  const { reach } = step as StepDown;
  const word = { names: [{ name: 'Sand', language: 'en' }], at: [0.2 * reach, 0, 0.47 * reach] as Point };
  const steps: StepDown[] = [{ ...(step as StepDown), words: [{ ...word, narrowest: 0.4 * reach }] }];
  const words = (reaches: number) => wordsIn(steps, { width: reaches * reach, side: [0, 90] });
  expect(words(OPENS + 1)).toEqual([]);
  expect(words(2.3)).toEqual([]);
  const [seen] = words(1);
  expect(seen?.strength).toBe(1);
  // From right above over longitude 0, x leads to the bottom of the picture.
  expect(seen?.at[0]).toBeCloseTo(0, 9);
  expect(seen?.at[1]).toBeCloseTo(-0.2, 9);
  expect(words(0.3)).toEqual([]);
});
