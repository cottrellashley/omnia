import { beforeAll, describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import type { Thing } from '../../contract/things.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { turnBy } from '../../engine/brain/hand.ts';
import { choose } from '../../engine/brain/moves.ts';
import { outlookOf, planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import { isSettled, type Plan } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type Cooked, cooked } from '../cook/cooked.ts';
import { worldOfMatter } from '../worlds/worlds.ts';
import { knownFrom } from './cooked.ts';
import { made, widthTo } from './known.ts';
import { WINDOW } from './views.ts';

/*
 * The way down into matter in the plans of the brain. The two small worlds here lead into the samples of the block itself,
 * out of the pages that the cook writes for them.
 */

/** What lies in the ground of the wall is a brick, which is one block that was cut out. */
const { blockOpensAtReaches: OPENS } = limits.pictures.sample;

/** Widths from one to another, evenly by doublings. */
function widthsFrom(from: number, to: number): number[] {
  const count = Math.ceil(10 * Math.abs(Math.log2(to / from)));
  return Array.from({ length: count + 1 }, (_, at) => from * (to / from) ** (at / count));
}

/** Which samples a plan shows. */
const samplesOf = ({ samples }: Plan) => samples?.samples.map(({ specimen }) => specimen);

describe('a place in a ground', { timeout: 60_000 }, () => {
  const [SPOT, BALL, STONE]: readonly [Id, Id, Id] = [
    'block:wall/spot',
    'block:wall/ball',
    'block:wall/stone',
  ];
  let whole: Cooked;
  let known: Known;
  let reach: number;
  let brick: PageName;
  beforeAll(async () => {
    whole = await cooked(worldOfMatter('wall'));
    known = await knownFrom(whole);
    const [step] = stepsOf(known, 'brick');
    [reach, brick] = [step?.reach ?? 0, step?.page ?? ''];
  });

  const view = (width: number, changes: Partial<View> = {}): View => {
    return { ...whole.world.release.firstView, width, ...changes };
  };
  const planAt = (width: number, changes: Partial<View> = {}) => planOf(known, view(width, changes), WINDOW);

  test('nothing of its matter shows from afar', () => {
    const wide = 1.01 * OPENS * reach;
    expect(planAt(wide).samples).toBeUndefined();
    expect(planAt(wide).things.find(({ thing }) => thing === SPOT)?.sign).toBe(1);
    // From there on it does.
    expect(samplesOf(planAt(0.99 * OPENS * reach))).toEqual(['block:matter/brick/block']);
  });

  test('the ground goes, until nothing of it is drawn or asked for', () => {
    let last = 1;
    for (const width of widthsFrom(OPENS * reach, 1.5 * reach)) {
      const plan = planAt(width);
      const { cut } = plan.samples ?? {};
      const isAlone = plan.samples !== undefined && cut === undefined;
      const rest = isAlone ? 0 : (cut?.rest ?? 1);
      expect(rest).toBeLessThanOrEqual(last);
      last = rest;
      expect(isSettled(plan)).toBe(true);
      expect(plan.things.some(({ thing, ball }) => thing === BALL && ball)).toBe(!isAlone);
      expect(plan.lamps.length > 0).toBe(!isAlone);
      expect(plan.centre?.thing).toBe(isAlone ? SPOT : BALL);
      expect(plan.centre?.stage === 'specimen').toBe(isAlone);
      // The signs go with it. That of the place itself goes as soon as its brick shows, because it lies right there.
      for (const { thing, sign } of plan.things.filter(({ drawn }) => drawn === 'mark')) {
        expect(sign).toBeLessThanOrEqual(thing === SPOT ? 1 - (cut?.shows ?? 0) : rest);
      }
    }
    expect(last).toBe(0);
  });

  test('the sample lies where the thing does, in the light that falls there', () => {
    const aside = turnBy(known, view(16 * reach), WINDOW, [0.13, -0.08]);
    const plan = planOf(known, aside, WINDOW);
    const [sample] = plan.samples?.samples ?? [];
    const face = plan.samples?.cut?.middle;
    // Without its matter, the place has a sign of its own.
    const bare = planOf({ ...known, material: () => [] }, aside, WINDOW);
    const spot = bare.things.find(({ thing }) => thing === SPOT);
    expect(spot?.at[0]).toBeCloseTo(0.13, 3);
    expect(sample?.reach).toBeCloseTo(1 / 16, 12);
    for (const way of [0, 1]) expect(face?.[way]).toBeCloseTo(spot?.at[way] ?? 1, 12);
    // The lamp stands to the west of this place and a little to its south, and north is up.
    const [right, up, toward] = plan.samples?.lamp ?? [0, 0, 0];
    expect(Math.hypot(right, up, toward)).toBeCloseTo(1, 12);
    expect(right).toBeLessThan(-0.3);
    expect(toward).toBeGreaterThan(0.6);
  });

  test('a page that is missing is asked for, and the ground stays as it was meanwhile', async () => {
    const without = await knownFrom(whole, (page) => page === brick);
    const now = view(10 * reach);
    const plan = planOf(without, now, WINDOW);
    expect(plan.samples).toBeUndefined();
    expect(plan.needs).toEqual([{ specimen: brick, bytes: expect.any(Number) }]);
    expect(plan.things.find(({ thing }) => thing === SPOT)?.sign).toBe(1);
    // From further out it is good to have besides, and so is asked for long before.
    const ahead = outlookOf(without, view(1e4 * reach), WINDOW);
    expect(ahead.needs).toEqual([]);
    expect(ahead.besides).toContainEqual(plan.needs[0]);
    // The page that names it comes before all that. This place has no size, so it is asked for from anywhere.
    const unnamed: Known = { ...without, material: () => undefined };
    for (const width of [10 * reach, 1e4 * reach]) {
      expect(planOf(unnamed, view(width), WINDOW).needs).toEqual([needOf(known, 'brick')]);
    }
  });

  test('a click changes nothing that is seen, and the way down goes with what it was about', () => {
    for (const [width, sample] of [
      [16 * reach, undefined],
      [4 * reach, undefined],
      [1.5 * reach, [35, 20]],
    ] as const) {
      const before = view(width, { angles: { ...view(1).angles, ...(sample && { sample }) } });
      for (const other of [BALL, STONE]) {
        const after = made(choose(known, before, other));
        expect(after.kept?.thing).toBe(SPOT);
        expect(near(planOf(known, after, WINDOW).samples)).toEqual(
          near(planOf(known, before, WINDOW).samples),
        );
        // What was turned belongs to what led down, and goes with it.
        expect(after.angles.sample).toEqual(sample);
        expect(widthTo(known, after, 5 * width).angles.sample).toBeUndefined();
      }
      // Nothing leads down any more once half of that has worn off, and it goes little by little.
      const clicked = made(choose(known, before, BALL));
      const shows = widthsFrom(width, 5 * width).map((width) => {
        const { samples } = planOf(known, widthTo(known, clicked, width), WINDOW);
        return samples ? (samples.cut?.shows ?? 1) : 0;
      });
      for (const [at, share] of shows.entries()) {
        expect(Math.abs(share - (shows[at - 1] ?? share))).toBeLessThan(0.21);
      }
      expect(shows.at(-1)).toBe(0);
    }
  });

  test('what a click has chosen leads down in its turn', () => {
    const clicked = made(choose(known, view(1.5 * reach), STONE));
    const plan = planOf(known, widthTo(known, clicked, 24 * reach), WINDOW);
    expect(samplesOf(plan)).toEqual(['block:matter/granite/block']);
  });

  test('a hand turns the sample once that stands alone, and the ground before', () => {
    const [far, close] = [view(20 * reach), view(1.5 * reach)];
    const moved = turnBy(known, far, WINDOW, [0.1, 0]);
    expect(moved.angles.sample).toBeUndefined();
    expect(moved.angles.ground).not.toEqual(far.angles.ground);
    const turned = turnBy(known, close, WINDOW, [0.1, 0]);
    expect({ ...turned, angles: { ...turned.angles, sample: undefined } }).toEqual({
      ...close,
      angles: { ...close.angles, sample: undefined },
    });
    // From above nobody sees how thick it is. So the eye has leant back by then, and goes round from there.
    const [longitude, latitude] = turned.angles.sample ?? [];
    expect(latitude).toBeCloseTo(45, 9);
    expect(longitude).toBeCloseTo(-90 - 18, 9);
    expect(planOf(known, turned, WINDOW).samples?.samples[0]?.axes).not.toEqual(
      planOf(known, close, WINDOW).samples?.samples[0]?.axes,
    );
    // On the way out it lies in the ground as it was cut.
    const out = planOf(known, widthTo(known, turned, 5 * reach), WINDOW).samples;
    expect(near(out)).toEqual(near(planAt(5 * reach).samples));
  });

  test('a hand that takes the place out of the picture takes its sample along', () => {
    const now = view(12 * reach);
    const shows = [0, 0.2, 0.3, 0.4, 0.45, 0.499].map((up) => {
      return planOf(known, turnBy(known, now, WINDOW, [0, up]), WINDOW).samples?.cut?.shows ?? 0;
    });
    const [most = 0] = shows;
    expect(shows[1]).toBeCloseTo(most, 12);
    expect(shows).toEqual([...shows].sort((one, other) => other - one));
    expect(shows.at(-1)).toBeLessThan(0.001);
  });
});

test('what lies in a wall shows its matter only from the side that the wall faces', {
  timeout: 60_000,
}, async () => {
  // The ball is so small here that a place can be seen from the side in a picture that shows its matter.
  const world = worldOfMatter('wall');
  const parts = world.parts.map((part) => {
    if (part.kind !== 'body' || part.of !== 'block:wall/ball') return part;
    return { ...part, phases: part.phases.map((phase) => ({ ...phase, radius: 0.2 })) };
  });
  const facing = async (faces: number | undefined): Promise<Plan> => {
    const things = world.things.map((thing): Thing => {
      if (thing.id !== 'block:wall/spot') return thing;
      return { ...thing, place: { ground: [20, 30], ...(faces !== undefined && { faces }) } };
    });
    const known = await knownFrom(await cooked({ ...world, parts, things }));
    // The eye stands 14 degrees to the south of the place.
    const angles = { stars: [20, 16], ground: [20, 16] } as const;
    return planOf(
      known,
      { ...world.release.firstView, pin: { follows: 'place' }, angles, width: 0.2 },
      WINDOW,
    );
  };
  const [level, south, north] = [await facing(undefined), await facing(180), await facing(0)];
  expect(level.samples?.cut?.shows).toBeGreaterThan(0.001);
  expect(south.samples?.cut?.shows).toBeGreaterThan(0.001);
  expect(north.samples).toBeUndefined();
  // Out of the wall is toward the eye and down in the picture. Out of the ground is up in it.
  expect(level.samples?.cut?.out[1]).toBeGreaterThan(0.2);
  expect(south.samples?.cut?.out[1]).toBeLessThan(-0.9);
});

describe('a lump that floats in space', { timeout: 60_000 }, () => {
  const [GRANITE, WATER]: readonly [Id, Id] = ['block:samples/granite', 'block:samples/water'];
  let world: World;
  let known: Known;
  beforeAll(async () => {
    const whole = await cooked(worldOfMatter('matter'));
    [world, known] = [whole.world, await knownFrom(whole)];
  });

  test.each([
    ['granite', () => GRANITE],
    ['water', () => WATER],
  ])('leads from the dark to the end of the ruler with a sample in every picture: %s', (material, thing) => {
    const steps = stepsOf(known, material);
    const [first, last] = [steps[0], steps.at(-1)];
    if (!first || !last) throw new Error('This way has no steps.');
    const seen = new Set<string>();
    for (const width of widthsFrom(OPENS * first.reach, Math.max(world.release.ruler.smallest, last.reach))) {
      const plan = planOf(known, { ...world.release.firstView, chosen: thing(), width }, WINDOW);
      const names = samplesOf(plan) ?? [];
      if (width < 0.99 * OPENS * first.reach) expect(names.length, `${width} m`).toBeGreaterThan(0);
      for (const name of names) seen.add(name);
      expect(isSettled(plan)).toBe(true);
      expect(plan.restsOn.directory).toContainEqual(needOf(known, material).directory);
    }
    expect(seen.size).toBe(steps.length);
  });

  test('a hand turns it as it turns everything there', () => {
    const view: View = { ...world.release.firstView, width: 1e-6 };
    const turned = turnBy(known, view, WINDOW, [0.2, 0.1]);
    expect(turned.angles.sample).toBeUndefined();
    expect(turned.angles.stars).not.toEqual(view.angles.stars);
    expect(planOf(known, turned, WINDOW).samples?.samples[0]?.axes).not.toEqual(
      planOf(known, view, WINDOW).samples?.samples[0]?.axes,
    );
  });
});

function stepsOf(known: Known, material: string) {
  const [first] = known.material(material) ?? [];
  if (!first) throw new Error(`Nothing leads down into ${material}.`);
  return first.steps;
}

function needOf({ release }: Known, part: string) {
  return { directory: { release: release.name, holds: 'material', part } } as const;
}

/** The same numbers without their last digits. */
function near<Value>(value: Value): Value {
  return JSON.parse(
    JSON.stringify(value ?? null, (_, part) =>
      typeof part === 'number' ? Number(part.toFixed(7)) + 0 : part,
    ),
  );
}
