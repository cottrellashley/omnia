import { beforeAll, describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import { compassAt, type Offset, pairOf, wayTo } from '../../contract/plane.ts';
import type { Thing } from '../../contract/things.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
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
      // It goes little by little, and is gone once half of that has worn off.
      const clicked = made(choose(known, before, BALL));
      const shows = widthsFrom(width, 5 * width).map((width) => {
        const { samples } = planOf(known, widthTo(known, clicked, width), WINDOW);
        return samples ? (samples.cut?.shows ?? 1) : 0;
      });
      for (const [at, share] of shows.entries()) {
        expect(Math.abs(share - (shows[at - 1] ?? share))).toBeLessThan(0.21);
      }
      // From then on the ball leads down itself, as it does for whoever has not come from here.
      const back = view(width, { chosen: BALL });
      for (const times of [5, 20]) {
        const share = widthTo(known, clicked, times * width);
        const [now, alone] = [share, { ...back, width: share.width }].map((view) => {
          return samplesOf(planOf(known, view, WINDOW));
        });
        expect(now).toEqual(alone);
      }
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

describe('whatever lies under the middle of the picture', { timeout: 60_000 }, () => {
  const [BALL, CORNER]: readonly [Id, Id] = ['block:street/ball', 'block:street/corner'];
  const RADIUS = 1e6;
  let whole: Cooked;
  let known: Known;
  let first: View;
  beforeAll(async () => {
    whole = await cooked(worldOfMatter('street'));
    known = await knownFrom(whole);
    first = whole.world.release.firstView;
  });

  /** A view of the ball with nothing chosen on it, whose line of sight goes through a place of the corner at some height. */
  function over([east, north]: Offset, height: number, width: number, changes: Partial<View> = {}): View {
    // The eye leans back by 45 degrees, away from the north.
    const ground = pairOf(wayTo(compassAt([20, 30]), [east, north + height], RADIUS));
    return { ...first, width, angles: { stars: ground, ground }, ...changes };
  }

  const [BRICK, GRANITE, POND]: readonly [Id, Id, Id] = [
    'block:matter/brick/block',
    'block:matter/granite/block',
    'block:matter/water/pond',
  ];
  test.each<[string, Offset, number, Id, readonly [number, number, number]]>([
    ['a wall of brick', [-50, 0], 25, BRICK, [0, -Math.SQRT1_2, Math.SQRT1_2]],
    ['a wall of granite', [25, 7], 40, GRANITE, [-0.1961, -0.6934, 0.6934]],
    ['a pavement', [0, -30], 20, GRANITE, [0, Math.SQRT1_2, Math.SQRT1_2]],
    ['a pond', [60, -60], 20, POND, [0, Math.SQRT1_2, Math.SQRT1_2]],
  ])('leads down by the wheel alone, all the way: %s', (_, place, height, specimen, out) => {
    const names = new Set<Id>();
    let last = 1;
    for (const width of widthsFrom(25, 1e-3)) {
      const plan = planOf(known, over(place, height, width), WINDOW);
      expect(isSettled(plan), `${width} m`).toBe(true);
      for (const name of samplesOf(plan) ?? []) names.add(name);
      const { cut } = plan.samples ?? {};
      const rest = plan.samples ? (cut?.rest ?? 0) : 1;
      expect(rest).toBeLessThanOrEqual(last);
      last = rest;
      if (!cut || cut.kept === 0) continue;
      // The sample lies in the middle of the picture, and faces as the surface does.
      expect(Math.hypot(cut.middle[0], cut.middle[1]), `${width} m`).toBeLessThan(0.02 / width);
      for (const axis of [0, 1, 2] as const) expect(cut.out[axis]).toBeCloseTo(out[axis], 2);
    }
    expect([...names][0]).toBe(specimen);
    expect(last).toBe(0);
  });

  test('the sample takes the colour of its wall along, and a pavement tells none', () => {
    const cutFrom = (place: Offset, height: number) => {
      return planOf(known, over(place, height, 0.05), WINDOW).samples?.samples[0]?.cutFrom;
    };
    // The kit draws such a wall in #a97a60. That is as much red, green and blue light. A page keeps red and blue in 32 steps.
    const { colour, wash } = cutFrom([-50, 0], 25) ?? {};
    for (const [at, light] of [0.397, 0.195, 0.117].entries())
      expect(Math.abs((colour?.[at] ?? 0) - light)).toBeLessThan(0.025);
    expect(wash).toBe('#9e6e5c');
    expect(cutFrom([0, -30], 20)).toEqual({ wash: expect.any(String) });
  });

  test('leads nowhere into tin, out of which nobody has cut a sample', () => {
    for (const width of [10, 0.5, 0.01, 1e-6]) {
      const plan = planOf(known, over([-95, 40], 23.5, width), WINDOW);
      expect(plan.samples).toBeUndefined();
      expect(isSettled(plan)).toBe(true);
    }
  });

  test.each<[string, Offset, number]>([
    ['on a path of which nobody says it', [-50, -60], 20],
    ['far from any piece of ground', [4e5, -3e5], 0],
  ])('leads into what the ball is made of where nothing else says it: %s', (_, place, height) => {
    const names = new Set<Id>();
    for (const width of widthsFrom(25, 1e-3)) {
      const plan = planOf(known, over(place, height, width), WINDOW);
      expect(isSettled(plan), `${width} m`).toBe(true);
      for (const name of samplesOf(plan) ?? []) names.add(name);
    }
    expect([...names][0]).toBe(GRANITE);
    expect(planOf(known, over(place, height, 1e-3), WINDOW).samples?.cut).toBeUndefined();
  });

  test('nobody asks for any of it from far off', () => {
    const { fromMetres } = limits.pictures.underMiddle;
    const asks = (width: number) => {
      const { directory } = planOf(known, over([-50, 0], 25, width), WINDOW).restsOn;
      return directory.some(({ holds }) => holds === 'material');
    };
    expect(asks(1.01 * fromMetres)).toBe(false);
    expect(asks(0.99 * fromMetres)).toBe(true);
  });

  test('a page that is missing is asked for, and the wall stays as it was meanwhile', async () => {
    const now = over([-50, 0], 25, 0.05);
    const { restsOn } = planOf(known, now, WINDOW);
    const [step] = stepsOf(known, 'brick');
    const [ground, stands, sample] = [
      restsOn.pages.filter((page) => known.heights(page)),
      restsOn.pages.filter((page) => known.stays(page)),
      restsOn.pages.filter((page) => page === step?.page),
    ];
    for (const pages of [ground, stands, sample]) {
      expect(pages).not.toEqual([]);
      const without = await knownFrom(whole, (page) => pages.includes(page));
      const plan = planOf(without, now, WINDOW);
      const asked = plan.needs.flatMap((need) => Object.values(need));
      for (const page of pages) expect(asked).toContain(page);
      expect(isSettled(plan)).toBe(false);
      if (pages !== ground) expect(plan.samples).toBeUndefined();
    }
  });

  test('a click changes nothing that is seen', () => {
    for (const width of [0.2, 0.04, 0.01]) {
      const before = over([-50, 0], 25, width);
      const after = made(choose(known, before, CORNER));
      expect(after.chosen).toBe(CORNER);
      expect(near(planOf(known, after, WINDOW).samples)).toEqual(near(planOf(known, before, WINDOW).samples));
    }
  });

  test('a hand turns the sample once that stands alone, and lets go of its side as it moves the ground', () => {
    const close = over([-50, 0], 25, 0.018);
    const turned = turnBy(known, close, WINDOW, [0.1, 0]);
    expect(turned.angles.ground).toEqual(close.angles.ground);
    expect(turned.angles.sample).toBeDefined();
    // On the way out it keeps that side, for whoever comes back to the same place.
    const out = widthTo(known, turned, 1);
    expect(out.angles.sample).toEqual(turned.angles.sample);
    expect(out.chosen).toBe(BALL);
    const moved = turnBy(known, out, WINDOW, [0.1, 0]);
    expect(moved.angles.ground).not.toEqual(out.angles.ground);
    expect(moved.angles.sample).toBeUndefined();
  });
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

describe('what fills a thing by date', { timeout: 60_000 }, () => {
  const onDay = (day: number): ExactDate => ({ day, nanoseconds: 0 });
  const dayOf = (year: number) => Math.round((year - 1970) * 365.2425);
  const LUMP: Id = 'block:samples/granite';
  let world: World;
  let known: Known;
  beforeAll(async () => {
    const plain = worldOfMatter('matter');
    // It is granite for twenty years, nothing for ten, and water after that.
    const things = plain.things.map(({ material, ...thing }): Thing => {
      if (thing.id !== LUMP) return { ...thing, ...(material !== undefined && { material }) };
      const from = (year: number) => ({ date: onDay(dayOf(year)), doubt: { days: 0, nanoseconds: 0 } });
      const filledWith = [
        { material: 'granite' },
        { date: from(1990), material: 'nothing' },
        { date: from(2000), material: 'water' },
      ];
      return { ...thing, filledWith };
    });
    const whole = await cooked({ ...plain, things });
    [world, known] = [whole.world, await knownFrom(whole)];
  });

  const planOn = (day: number, width: number) => {
    return planOf(known, { ...world.release.firstView, chosen: LUMP, date: onDay(day), width }, WINDOW);
  };
  /** How much of what lies round the sample is left on a date. */
  const leftOn = (plan: Plan) => (plan.samples ? (plan.samples.cut?.rest ?? 0) : 1);

  test('leads down into what is there on the date, and nowhere where that is nothing', () => {
    const { reach } = stepsOf(known, 'granite')[0] as { reach: number };
    for (const [year, sample] of [
      [1980, 'granite'],
      [1995, undefined],
      [2015, 'water'],
    ] as const) {
      const plan = planOn(dayOf(year), reach);
      const [name] = samplesOf(plan) ?? [];
      if (sample) expect(name, `${year}`).toMatch(`block:matter/${sample}/`);
      else expect(plan.samples, `${year}`).toBeUndefined();
      expect(isSettled(plan)).toBe(true);
    }
  });

  test('goes over from one to the next without a jump, and shows neither at that moment', () => {
    const { reach } = stepsOf(known, 'water')[0] as { reach: number };
    let last = leftOn(planOn(dayOf(1985), reach));
    expect(last).toBe(0);
    let most = 0;
    for (let day = dayOf(1985); day < dayOf(2006); day += 10) {
      const plan = planOn(day, reach);
      const left = leftOn(plan);
      expect(Math.abs(left - last), `day ${day}`).toBeLessThan(0.05);
      if (plan.samples) {
        const [name = ''] = samplesOf(plan) ?? [];
        expect(name).toMatch(day < dayOf(1995) ? 'granite' : 'water');
      }
      last = left;
      most = Math.max(most, left);
    }
    expect(most).toBe(1);
    expect(last).toBe(0);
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
