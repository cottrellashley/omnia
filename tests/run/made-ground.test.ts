import { beforeAll, describe, expect, test } from 'vitest';
import { heightNear } from '../../contract/heights.ts';
import { type GroundToMake, isMade, madeFrom } from '../../contract/made.ts';
import type { Pair } from '../../contract/places.ts';
import type { Direction, Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Pin, View, Window } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { placeIn } from '../../engine/brain/tiles.ts';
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

/** Places all over a picture of the land, as ways out of the middle of the ball along the axes of the land. */
function placesSeen({ lands: [land], things, window, width }: Plan, known: Known): readonly Direction[] {
  const ball = things.find(({ thing }) => thing === HOME);
  if (!land || !ball) return [];
  const {
    at: [aside, above, toward],
    radius,
  } = ball;
  const [right, up] = [window.across / window.down / 2, 1 / 2];
  // The middle of the picture lies on the land, or not far from it. So the land that is seen lies round there.
  const steps = Array.from({ length: 41 }, (_, step) => (step - 20) / 10);
  return steps.flatMap((across) => {
    return steps.flatMap((high): Direction[] => {
      const beside = [across - aside, high - above, -toward] as const;
      const long = Math.hypot(...beside);
      const way = land.axes.map((axis) => dot(axis, beside) / long) as unknown as Direction;
      const under = land.tiles.find(({ tile }) => isOn(tile, way));
      const held = under?.heights && known.heights(under.heights.page);
      const on = held && placeIn(under.heights?.over ?? under.tile, way);
      if (!on) return [];
      const metres = heightNear({ ...held.header, numbers: held.numbers }, ...on);
      const far = (radius + (metres * land.risen) / width) / long;
      const isSeen = Math.abs(aside + far * beside[0]) < right && Math.abs(above + far * beside[1]) < up;
      return isSeen ? [way] : [];
    });
  });
}

function isOn(tile: Tile, way: Direction): boolean {
  return placeIn(tile, way)?.every((share) => share >= 0 && share <= 1) ?? false;
}

function dot(one: readonly number[], other: readonly number[]): number {
  return one.reduce((sum, share, at) => sum + share * (other[at] ?? 0), 0);
}

/** The same world with hills so many times as high. */
function withHills(world: World, times: number): World {
  const typicalGrounds = world.typicalGrounds.map((rules) => {
    const kinds = rules.kinds.map((kind) => {
      return { ...kind, waves: kind.waves.map((wave) => ({ ...wave, high: times * wave.high })) };
    });
    return { ...rules, kinds };
  });
  return { ...world, typicalGrounds };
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

  test('leaves the surveyed centre to its author and keeps the generated countryside outside its rim', async () => {
    const { planned } = await open();
    const [town] = whole.world.parts.filter(({ kind }) => kind === 'ground');
    expect(town?.of).toBe(TOWN);
    // The town reaches 300 m from its middle. A degree is 106.5 km.
    const beside = (metres: number, width: number) => {
      const at: Pair = [TOWN_AT[0], TOWN_AT[1] - metres / 106_500];
      return planned(viewOf({ at, year: 2000, width, pin: RIDES }), WINDOW);
    };
    const centre = await beside(0, 80);
    expect(centre.lands.map(({ of }) => of)).toEqual([TOWN]);
    expect(pagesOf(centre).filter(isMade)).toEqual([]);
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
      ).toEqual([TOWN, HOME]);
      const pieces = pagesOf(plan).filter(isMade).map(madeFrom);
      expect(pieces.length).toBeGreaterThan(0);
      expect(pieces.some((p) => p.holds !== 'here' && p.reserves?.some((r) => !r.strip))).toBe(true);
    }
    const plan = await beside(3_000, 500);
    expect(plan.lands.map(({ of }) => of)).toEqual([HOME]);
    expect(pagesOf(plan).some(isMade)).toBe(true);
  });

  // To an eye that leans back a hill lies further up in the picture. The higher the rules let one be, the more tiles may lie
  // in a picture, for all that anybody knows who asks the rules alone. The land that is there says which of them do.
  test('lies under every place of a picture, however near the eye comes and however high a hill may be', async () => {
    const tall = await cooked(coarser(withHills(worldWithMadeGround(), 12), 4));
    const { known, planned } = await openRelease(tall.shelf, tall.world.release.name);
    const wholes = randomWholes(221n);
    const random = (from: number, to: number) => from + ((to - from) * wholes(0, 1e6)) / 1e6;
    for (let round = 0; round < 24; round += 1) {
      const [middle = [0, 0]] = [WOODS, DESERT].slice(wholes(0, 2));
      const at: Pair = [middle[0] + random(-1, 1), middle[1] + random(-1, 1)];
      const look = { at, year: 2000, width: 10 ** random(-0.3, 2) };
      const plan = await planned(viewOf(look), WINDOW);
      const covers = pagesOf(plan).flatMap((page) => {
        const made = isMade(page) ? madeFrom(page) : undefined;
        return made?.holds === 'covers' && known.stays(page)?.header.entries ? [made.tile] : [];
      });
      const places = placesSeen(plan, known);
      expect(places.length, JSON.stringify(look)).toBeGreaterThan(20);
      const bare = places.filter((place) => !covers.some((tile) => isOn(tile, place)));
      expect(bare.length, `${JSON.stringify(look)}, of ${places.length}`).toBe(0);
      if (look.width < 10) expect(pagesOf(plan).length, JSON.stringify(look)).toBeLessThan(30);
    }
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
