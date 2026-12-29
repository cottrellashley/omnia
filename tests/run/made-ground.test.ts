import { beforeAll, describe, expect, test } from 'vitest';
import { type GroundToMake, isMade, madeFrom } from '../../contract/made.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Pin, View, Window } from '../../contract/view.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { LandTile, Plan } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { openRelease } from '../../tools/prove/release.ts';
import { type Cooked, coarser, cooked } from '../cook/cooked.ts';
import { randomWholes } from '../random.ts';
import { worldWithMadeGround } from '../worlds/worlds.ts';

/*
 * The ground that is made by rules, from the view down to the names of its pages. The engine's own room holds the pages, and
 * makes each that a picture asks for.
 */

const PATIENCE = 120_000;
const WINDOW: Window = {
  across: 640,
  down: 480,
  quality: { across: 640, down: 480, pictures: 60 },
  beat: 0,
};
const [HOME, TOWN] = ['block:one/home', 'block:one/town'];
/** The town lies on this plate, at this place when the plate has turned by 0. */
const RIDES: Pin = { follows: 'place', rides: 'north' };
const TOWN_AT: Pair = [12.48, 41.89];

const inYear = (year: number): ExactDate => ({ day: Math.floor((year - 2000) * 365.2425), nanoseconds: 0 });

let whole: Cooked;
beforeAll(async () => {
  whole = await cooked(coarser(worldWithMadeGround(), 4));
}, PATIENCE);

const open = () => openRelease(whole.shelf, whole.world.release.name);

interface Look {
  readonly at: Pair;
  readonly year: number;
  readonly width: number;
  readonly pin?: Pin;
}

function viewOf({ at, year, width, pin = { follows: 'body' } }: Look): View {
  const { firstView } = whole.world.release;
  const { kept: _, away: __, picked: ___, ...still } = firstView;
  return {
    ...still,
    chosen: HOME,
    pin,
    angles: { stars: firstView.angles.stars, ground: at },
    width,
    date: inYear(year),
  };
}

const [WOODS, DESERT, SEA, ICE] = [
  [-12, 30],
  [24, 20],
  [60, 0],
  [40, 86],
] as const;

const heightsOf = ({ lands }: Plan) => {
  return lands.flatMap(({ tiles }) => tiles.flatMap(({ heights }) => heights?.page ?? []));
};

/** How many stays of each sort lie on the made pages of a picture. */
function staysIn(plan: Plan, known: Known): Record<'covers' | 'crowds', number> {
  const all = { covers: 0, crowds: 0 };
  for (const { page } of plan.stays.flatMap(({ pages }) => pages)) {
    const made = isMade(page) ? madeFrom(page) : undefined;
    if (made?.holds === 'covers' || made?.holds === 'crowds') {
      all[made.holds] += known.stays(page)?.header.entries ?? 0;
    }
  }
  return all;
}

const pagesOf = (plan: Plan) => plan.stays.flatMap(({ pages }) => pages.map(({ page }) => page));

describe('ground that is made by rules', { timeout: PATIENCE }, () => {
  test.each([
    ['land with trees', WOODS],
    ['a desert', DESERT],
    ['the sea', SEA],
    ['the ice', ICE],
  ] as const)('is there on %s, from the width where the ground rises', async (what, at) => {
    const { known, planned } = await open();
    const from = limits.pictures.groundRises.fromMetres;
    const wide = await planned(viewOf({ at, year: 2000, width: from + 1 }), WINDOW);
    expect([wide.lands, wide.stays]).toEqual([[], []]);
    for (const width of [from - 1, 3_000, 400, 30]) {
      const plan = await planned(viewOf({ at, year: 2000, width }), WINDOW);
      expect(plan.lands.map(({ on }) => on)).toEqual([HOME]);
      // All its heights are here, and each tile has some.
      expect(heightsOf(plan).length, `${width} m wide`).toBe(plan.lands[0]?.tiles.length);
      const { covers, crowds } = staysIn(plan, known);
      if (width < from / 2) expect(covers, `${width} m wide`).toBeGreaterThan(0);
      expect(crowds > 0, `${width} m wide`).toBe(what === 'land with trees' && width < 1_000);
    }
  });

  test('is nowhere in a picture that shows any of a ground which somebody has described', async () => {
    const { planned } = await open();
    const [town] = whole.world.parts.filter(({ kind }) => kind === 'ground');
    expect(town?.of).toBe(TOWN);
    // The town reaches 300 m from its middle. A degree is 106.5 km.
    const beside = (metres: number, width: number) => {
      const at: Pair = [TOWN_AT[0], TOWN_AT[1] - metres / 106_500];
      return planned(viewOf({ at, year: 2000, width, pin: RIDES }), WINDOW);
    };
    for (const [metres, width] of [
      [0, 9_000],
      [0, 300],
      [250, 100],
      [1_000, 2_000],
    ] as const) {
      const plan = await beside(metres, width);
      expect(
        plan.lands.map(({ of }) => of),
        `${metres} m from it, ${width} m wide`,
      ).toEqual([TOWN]);
      expect(pagesOf(plan).filter(isMade)).toEqual([]);
    }
    const plan = await beside(3_000, 500);
    expect(plan.lands.map(({ of }) => of)).toEqual([HOME]);
    expect(pagesOf(plan).some(isMade)).toBe(true);
  });

  // Nothing about it is remembered but what the last picture showed while a page is missing, and here none is.
  test('is the same by every way that leads to a view', async () => {
    const wholes = randomWholes(77n);
    const random = (from: number, to: number) => from + ((to - from) * wholes(0, 1e6)) / 1e6;
    const anyLook = (): Look => {
      const [middle = [0, 0]] = [WOODS, DESERT, ICE, SEA].slice(wholes(0, 4));
      return {
        at: [middle[0] + random(-1, 1), middle[1] + random(-1, 1)],
        year: [2000, 1850, -5_000, -20_000, -15e6, -310e6][wholes(0, 6)] as number,
        width: 10 ** random(1, 4.2),
        ...(wholes(0, 2) === 0 && { pin: RIDES }),
      };
    };
    const travelled = await open();
    let made = 0;
    for (let round = 0; round < 12; round += 1) {
      const look = anyLook();
      for (const way of [anyLook(), { ...look, year: anyLook().year }, { ...look, width: 6_000 }]) {
        await travelled.planned(viewOf(way), WINDOW);
      }
      const [there, straight] = [
        await travelled.planned(viewOf(look), WINDOW),
        await (await open()).planned(viewOf(look), WINDOW),
      ];
      expect(there, JSON.stringify(look)).toEqual(straight);
      made += pagesOf(straight).filter(isMade).length;
    }
    expect(made).toBeGreaterThan(100);
  });

  test('travels with its land, tile by tile', async () => {
    const { planned } = await open();
    const under = async (year: number) => {
      const plan = await planned(viewOf({ at: WOODS, year, width: 2_000, pin: RIDES }), WINDOW);
      const [land] = plan.lands;
      const far = ({ near }: LandTile) => Math.hypot(...near.at);
      const [nearest] = land?.tiles.toSorted((one, other) => far(one) - far(other)) ?? [];
      return nearest?.heights && madeFrom(nearest.heights.page);
    };
    // Back then its plate had still to turn by 81 degrees.
    const [now, then] = [await under(2000), await under(-280e6)];
    expect(now).toMatchObject({ holds: 'heights', plate: 'north' });
    expect(then).toMatchObject({ plate: 'north', tile: (now as GroundToMake).tile });
  });
});
