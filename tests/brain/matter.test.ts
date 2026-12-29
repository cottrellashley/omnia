import { describe, expect, test } from 'vitest';
import type { Pair, Point } from '../../contract/places.ts';
import type { Window } from '../../contract/view.ts';
import type { StepDown, WayDown } from '../../contract/way-down.ts';
import { lampSeen, liesIn, samplesIn, type ViewWithin, wordsIn } from '../../engine/brain/matter.ts';
import { into, lookingFrom } from '../../engine/brain/vectors.ts';
import type { Cut, SamplesSeen } from '../../engine/plan/samples.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { exactly, precise } from '../oracles/precise.ts';
import { add, type Vector as Exact } from '../oracles/vectors.ts';
import { eyeFrom, lookedAt, middlesOf, seenAt } from '../oracles/way-down.ts';
import { randomWholes } from '../random.ts';
import { WINDOW } from './views.ts';

/* What a view shows of matter from within: the samples of a way down, from the surface of a wall to the last of them. */

const { opensAtReaches: OPENS, blockOpensAtReaches: BLOCK, hidesAtReaches: HIDES } = limits.pictures.sample;
/** Between these widths, in reaches of a step, the middle of the picture goes to where the next step lies. */
const SLIDES: Pair = [HIDES, 0.5];

const random = randomWholes(16n);
const share = () => random(0, 1_000_001) / 1_000_000;
const between = (least: number, most: number) => least + (most - least) * share();

/**
 * A way down of some steps. Each is so many times smaller than the one it lies in, and lies anywhere in that. The first of
 * them is a heap, or one block that was cut out.
 */
function wayOf(steps: number, first: 'heap' | 'block' = 'heap', smaller = () => between(6, 4000)): WayDown {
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
      ...(at === 0 && { top: 0.47 * own, ...(first === 'block' && { isBlock: true }) }),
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
const OUTSIDE = { side: GROUND, lamp: lampSeen(GROUND, [-142, 36]), colour: [0.42, 0.17, 0.1] } as const;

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

describe('the light that an eye lets in over level ground', () => {
  const way = wayOf(4, 'block');
  const used = (height: number, reaches: number, side = GROUND) => {
    const outside = { ...OUTSIDE, lamp: lampSeen(GROUND, [40, height]) };
    const view = { width: reaches * first(way).reach, side, lies: liesIn([0, 0, 1]), outside };
    return samplesIn(way, view, WINDOW)?.used ?? 1;
  };
  /** How much of the light of a lamp at that height, in degrees, comes to level ground. */
  const comes = (height: number) => Math.max(0, Math.sin((height * Math.PI) / 180));

  test('makes the ground as light under a low lamp as under a high one, where a camera sees it', () => {
    for (let height = 7; height < 44.4; height += 0.3) {
      expect(comes(height) * used(height, 5), `${height} degrees`).toBeCloseTo(0.7, 9);
    }
  });

  test('leaves a high lamp as it is, and the night dark', () => {
    for (const height of [-90, -30, -5, 0, 45, 60, 90]) expect(used(height, 5), `${height} degrees`).toBe(1);
  });

  test('only ever grows as a lamp comes up, and by small steps', () => {
    for (let [height, before] = [0, 0]; height < 90; height += 0.1) {
      const light = comes(height) * used(height, 5);
      expect(light - before, `${height} degrees`).toBeGreaterThan(-1e-9);
      expect(light - before, `${height} degrees`).toBeLessThan(0.03);
      before = light;
    }
  });

  test('is the same however a hand turns the sample', () => {
    for (const reaches of [9, 2.9, 2.4, 1]) expect(used(10, reaches, [130, -70])).toBe(used(10, reaches));
  });

  test('comes on the way in, by small steps, as the picture goes over to what a camera sees', () => {
    expect(used(10, 40)).toBe(1);
    for (let [reaches, before] = [40, 1]; reaches > 1; reaches /= 1.01) {
      const now = used(10, reaches);
      expect(now / before, `${reaches} reaches`).toBeGreaterThan(1 - 1e-9);
      expect(now / before, `${reaches} reaches`).toBeLessThan(1.03);
      before = now;
    }
    expect(used(10, 1)).toBeCloseTo(0.7 / comes(10), 9);
  });
});

describe.each([
  ['a heap', 'heap', OPENS],
  ['a block', 'block', BLOCK],
] as const)('the way in from a surface to %s', (_, kind, opens) => {
  const way = wayOf(4, kind);
  const { reach } = first(way);
  const at = (reaches: number, side: Pair = GROUND) => {
    return samplesIn(way, { width: reaches * reach, side, lies: LIES, outside: OUTSIDE }, WINDOW);
  };
  /** How the sample lies in the surface, evenly by doublings from where it begins to show to where it stands alone. */
  const cuts = () => {
    const widths = Array.from({ length: 200 }, (_, nth) => 0.999 * opens * (2.41 / opens) ** (nth / 199));
    return widths.map((reaches) => ({ reaches, cut: at(reaches)?.cut as Cut }));
  };

  test('begins where nothing of the sample can be told', () => {
    expect(at(opens * 1.001)).toBeUndefined();
    const { samples, cut } = at(opens * 0.999) as SamplesSeen;
    expect(samples).toHaveLength(1);
    expect(cut?.shows).toBeLessThan(1e-3);
    expect(cut).toMatchObject({ rest: 1, kept: 1, stays: 1 });
  });

  test('gives up the surface bit by bit, and nothing of it comes back', () => {
    const all = cuts();
    for (const [nth, { cut }] of all.entries()) {
      const before = all[nth - 1]?.cut ?? cut;
      for (const part of ['lit', 'rest', 'kept', 'stays'] as const)
        expect(cut[part] ?? 1).toBeLessThanOrEqual(before[part] ?? 1);
      for (const part of ['shows', 'dusk'] as const)
        expect(cut[part]).toBeGreaterThanOrEqual(before[part] - 1e-12);
    }
    const last = all.at(-1)?.cut;
    expect(last?.rest).toBe(0);
    expect(last?.stays).toBe(0);
    expect(last?.dusk).toBe(1);
  });

  test('covers all of the picture with the look of the sample before the surface sinks', () => {
    for (const { reaches, cut } of cuts()) {
      const { sunk = 0, spread = 0, shows } = cut;
      // Until then the surface lies a hair over the face, so that nobody sees the edges of the sample.
      const deep = sunk * reaches;
      if (reaches >= 7) expect(deep).toBeCloseTo(-0.004, 12);
      else expect(deep).toBeGreaterThan(-0.004);
      if (deep > 0) {
        expect(spread).toBeGreaterThan(2 * Math.hypot(8 / 9, 0.5));
        expect(shows).toBe(1);
      }
    }
  });

  test('spreads that look from the middle outward, and never takes it back', () => {
    const spreads = cuts().map(({ reaches, cut: { spread = 0 } }) => spread * reaches);
    for (const [nth, reached] of spreads.entries())
      expect(reached).toBeGreaterThanOrEqual((spreads[nth - 1] ?? 0) - 1e-9);
    // It begins small in the middle, and has come to the corners by the time that it shows in full.
    expect(spreads[0]).toBeCloseTo(8, 2);
    const inFull = cuts().find(({ cut: { shows } }) => shows === 1);
    expect(inFull?.cut.spread).toBeGreaterThan(2 * Math.hypot(8 / 9, 0.5));
  });

  test('says how far a ground that looks like its heap still covers it: all of it at first, and none before it sinks', () => {
    for (const { reaches, cut } of cuts()) {
      const { lifted, sunk = 0 } = cut;
      if (kind === 'block') {
        expect(lifted).toBeUndefined();
        continue;
      }
      const high = (lifted ?? Number.NaN) * reaches;
      if (reaches >= 16) expect(high).toBeCloseTo(0.3, 12);
      else expect(high).toBeLessThan(0.3);
      if (sunk > 0) expect(high).toBe(0);
    }
  });

  test('leaves the first sample the colour of the surface, and none further down', () => {
    const { outside } = way;
    for (let reaches = 0.99 * opens; reaches > 1; reaches /= 1.2) {
      const [sample, ...others] = at(reaches)?.samples ?? [];
      expect(sample?.cutFrom).toEqual({ wash: outside?.wash, colour: OUTSIDE.colour });
      for (const other of others) expect(other.cutFrom).toBeUndefined();
    }
    const deeper = samplesIn(
      way,
      { width: 2 * last(way).reach, side: GROUND, lies: LIES, outside: OUTSIDE },
      WINDOW,
    );
    expect(deeper?.samples.map(({ cutFrom }) => cutFrom)).toEqual([undefined]);
  });

  test('leaves the sample as it was cut for as long as the surface is lit, whatever side a visitor has turned to', () => {
    for (const reaches of [40, 20, 12, 8, 6, 4.7].filter((reaches) => reaches < opens)) {
      const [one, other] = [at(reaches), at(reaches, [130, -70])] as [SamplesSeen, SamplesSeen];
      expect(one).toEqual(other);
      expect([one.perspective, one.lamp]).toEqual([0, OUTSIDE.lamp]);
      // The middle of its face lies in the middle of the picture, and the plane of the surface goes through it.
      const { middle, out } = one.cut as NonNullable<SamplesSeen['cut']>;
      expect(Math.hypot(...middle)).toBeLessThan(1e-12);
      expect(out).toEqual(into(lookingFrom(GROUND), LIES[2]));
    }
  });

  test('ends with the first sample alone, in a light of its own and in the colour of the surface', () => {
    const [seen, alone] = [OUTSIDE, undefined].map((outside) => {
      const view = {
        width: 1.79 * reach,
        side: [130, -70],
        lies: LIES,
        ...(outside && { outside }),
      } as const;
      return samplesIn(way, view, WINDOW) as SamplesSeen;
    });
    expect(seen).toEqual({
      ...alone,
      samples: alone?.samples.map((sample) => ({ ...sample, cutFrom: expect.anything() })),
    });
    expect(seen?.cut).toBeUndefined();
  });

  test('lets nobody turn the sample while anything of the surface can be seen round it', () => {
    for (let reaches = 0.99 * opens; reaches > 1.8; reaches /= 1.01) {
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

test.each(['heap', 'block'] as const)(
  'the ground goes over to what a camera sees from where %s begins',
  (kind) => {
    const way = wayOf(3, kind);
    const natural = (reaches: number) => {
      const view = { width: reaches * first(way).reach, side: GROUND, lies: LIES, outside: OUTSIDE };
      return samplesIn(way, view, WINDOW)?.natural ?? 0;
    };
    for (let [reaches, before] = [60, 0]; reaches > 1; reaches /= 1.01) {
      const now = natural(reaches);
      expect(now - before, `${reaches} reaches`).toBeGreaterThanOrEqual(0);
      expect(now - before, `${reaches} reaches`).toBeLessThan(0.03);
      before = now;
    }
    expect(natural(8)).toBe(1);
  },
);

test('nothing jumps on the way down', () => {
  const window: Window = WINDOW;
  for (let round = 0; round < 8; round += 1) {
    const way = wayOf(random(2, 7), round % 2 === 0 ? 'heap' : 'block');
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

test('what floats in space opens out of its middle, and to the corners at the end', () => {
  const corner = Math.hypot(8 / 9, 0.5);
  /** How much of what lies round a sample is gone, so far from its middle. */
  const goneAt = (cut: Cut | undefined, away: number) => {
    if (!cut) return 1;
    const thin = Math.min(1, Math.max(0, (away / cut.radius - 0.25) / 0.75));
    return (1 - cut.rest) * (1 - thin * thin * (3 - 2 * thin));
  };
  for (let round = 0; round < 8; round += 1) {
    const { outside: _, ...way } = wayOf(random(1, 4));
    const { reach } = first(way);
    const side: Pair = [between(-180, 180), between(-60, 90)];
    let last = { middle: 0, corner: 0, shows: 0 };
    for (const width of widthsOf(way, 100)) {
      const seen = samplesIn(way, { width, side }, WINDOW);
      if (!seen) {
        expect(width).toBeGreaterThan(OPENS * reach);
        continue;
      }
      const { cut } = seen;
      const now = { middle: goneAt(cut, 0), corner: goneAt(cut, corner), shows: cut?.shows ?? 1 };
      // Nothing comes back, and nothing jumps.
      for (const what of ['middle', 'corner', 'shows'] as const) {
        expect(now[what], `${what} at ${width / reach} reaches`).toBeGreaterThanOrEqual(last[what] - 1e-9);
        expect(now[what] - last[what], `${what} at ${width / reach} reaches`).toBeLessThan(0.05);
      }
      // Its lights shine before it opens. Once it is dark in the middle, half is gone where the sample ends, or more.
      expect(now.shows).toBeGreaterThanOrEqual(now.middle);
      if (now.middle > 0.99) expect(goneAt(cut, reach / width)).toBeGreaterThan(0.45);
      if (width > 7 * reach) expect(now.corner).toBeLessThan(0.01);
      last = now;
    }
    expect(last).toEqual({ middle: 1, corner: 1, shows: 1 });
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
