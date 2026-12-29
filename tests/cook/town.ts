import { sineAndCosine } from '../../contract/angles.ts';
import type { Sureness } from '../../contract/evidence.ts';
import { OWN_BYTES } from '../../contract/lives.ts';
import type { PageLink } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt, type Offset, wayTo as wayOnBall } from '../../contract/plane.ts';
import type { Direction } from '../../contract/tiles.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { type Carried, joined, type Shape, type Standing } from '../../cook/lives/standing.ts';
import { facesOf } from '../../kit/templates/building/faces.ts';
import { bytesOf } from '../../kit/templates/building/packed.ts';
import type { Solid } from '../../kit/templates/building/solid.ts';
import { randomWholes } from '../random.ts';

/*
 * A made-up town, and all that has stood in it through 2,000 years: 100,000 houses, sheds, great buildings, trees,
 * rocks, stalls, ships and people. It grows, burns down once, and has one century that is far busier than the others.
 * Nothing in it is true, and only the lengths of the lives and the crowding are like those of a real town.
 */

/** How much there is in the town. */
export const TOWNSFOLK = 100_000;

/** The body that the town lies on, and where its middle is. */
export const RADIUS = 5e6;
export const MIDDLE: Pair = [100, 20];

const NONE = { days: 0, nanoseconds: 0 };
const DAYS_A_YEAR = 365.2425;
const YEARS = 2_000;
export const BUSIEST = { from: 1_760, to: 1_860 };

export const TOWN_RELEASE = {
  name: 'town',
  calendar: { name: 'gregorian', dayZero: '0000-01-01' },
  start: { day: -1_600_000_000_000, nanoseconds: 0 },
  present: dateOf(YEARS),
};

/** The start of a year of the town. */
export function dateOf(year: number): ExactDate {
  return { day: Math.floor(year * DAYS_A_YEAR), nanoseconds: 0 };
}

/** From which year on so many lots of the town are built on. In the year 1000 a third of it burns down. */
const LOTS = [
  { year: 0, many: 6 },
  { year: 200, many: 40 },
  { year: 600, many: 200 },
  { year: 900, many: 700 },
  { year: 1_000, many: 500 },
  { year: 1_240, many: 1_200 },
  { year: 1_600, many: 1_600 },
  { year: BUSIEST.from, many: 2_600 },
  { year: BUSIEST.to, many: 3_000 },
  { year: YEARS, many: 3_000 },
] as const;

/** A place in the town: so many metres to the east and to the north of its middle. */
export type Spot = readonly [east: number, north: number];

const COMPASS = compassAt(MIDDLE);

/** The direction from the middle of the body to a spot in the town. */
export function wayTo(spot: Spot): Direction {
  return wayOnBall(COMPASS, spot, RADIUS);
}

/** Something in the town. The bytes that the cook leaves to others hold its number, so a test knows it again anywhere. */
export interface InTown extends Standing {
  readonly number: number;
  readonly spot: Spot;
}

/** Everything that ever stood in the town, the same in every run and on every machine. With fewer, it is a smaller town. */
export function townsfolk(many = TOWNSFOLK, seed = 18n): readonly InTown[] {
  const whole = randomWholes(seed);
  const all: InTown[] = [];
  const part = many / TOWNSFOLK;
  const { east: eastward, north: northward } = COMPASS;
  /** A share from 0 to 1, in a million steps. */
  const share = () => whole(0, 1_000_001) / 1_000_000;
  const between = (least: number, most: number) => least + (most - least) * share();

  /** Puts something up for so many days. What would outlast the present is there still. */
  function put(kind: Kind, from: number, days: number, spot: Spot, size: number): void {
    const dayOf = (at: number): ExactDate => {
      const day = Math.floor(at);
      return { day, nanoseconds: Math.floor((at - day) * 86_400_000) * 1_000_000 + whole(0, 1_000_000) };
    };
    const [start, end] = [dayOf(from), dayOf(from + days)];
    const { present } = TOWN_RELEASE;
    if (compareDates(start, present) >= 0 || compareDates(start, end) >= 0) return;
    const [sine, cosine] = sineAndCosine(whole(0, 360));
    const facing = [0, 1, 2].map((axis) => {
      return sine * (eastward[axis] as number) + cosine * (northward[axis] as number);
    }) as [number, number, number];
    const { models, sure } = KINDS[kind];
    const hasShape = kind === 'great' || (kind === 'house' && whole(0, 10) === 0);
    all.push({
      number: all.length,
      spot,
      way: wayTo(spot),
      facing,
      height: 100 + (spot[0] * spot[0] + spot[1] * spot[1]) / 40_000,
      life: {
        start: { date: start, doubt: NONE },
        ...(compareDates(end, present) < 0 && { end: { date: end, doubt: NONE } }),
      },
      size,
      // The furthest corner of a roof that is as high as it is wide.
      reach: 1.25 * size,
      sure,
      own: Uint8Array.from({ length: OWN_BYTES }, (_, byte) => all.length / 256 ** byte),
      ...(hasShape ? { shape: shapeOf(size) } : { model: modelOf(kind, whole(0, models)) }),
    });
  }
  /** A house with a flat roof. The larger it is, the more corners it has. */
  function shapeOf(size: number): Shape {
    const corners = 4 + Math.floor(size / 8) + whole(0, 5);
    const outline = Array.from({ length: corners }, (_, at): Offset => {
      const [sine, cosine] = sineAndCosine((360 / corners) * at);
      return [inSteps((size / 2) * cosine), inSteps((size / 2) * sine)];
    });
    const solid: Solid = {
      plan: { outline, yards: [] },
      from: 0,
      foot: 1,
      height: inSteps(size),
      floor: 3,
      bay: 2.5,
      chance: whole(0, 256),
      roof: {
        shape: 'flat',
        height: 0,
        along: 0,
        top: 0,
        leans: [0, 0],
        rim: 0,
        lifts: 0,
        plant: 0,
        tanks: 0,
      },
    };
    const walls = outline.map(() => ({ look: 'seen', rise: whole(0, 256), gap: whole(0, 256) }) as const);
    return { bytes: bytesOf(solid, { walls, roof: whole(0, 256) }), faces: facesOf(solid).length };
  }

  for (let rock = 0; rock < 60; rock += 1) {
    put('rock', -36_000_000 + whole(0, 1_000_000), 40_000_000, roundTheMiddle(2_000), between(1, 9));
  }
  for (const [at, spot] of lots(Math.ceil(3_000 * part)).entries()) build(at / part, spot);
  for (let great = 0; great < 40; great += 1) {
    put(
      'great',
      between(200, 1_900) * DAYS_A_YEAR,
      between(150, 1_050) * DAYS_A_YEAR,
      roundTheMiddle(500),
      between(30, 80),
    );
  }
  for (let tree = 0; tree < 4_000 * part; tree += 1) {
    const from = YEARS * Math.max(share(), share());
    put('tree', from * DAYS_A_YEAR, between(15, 215) * DAYS_A_YEAR, roundTheMiddle(900), between(5, 13));
  }
  while (all.length < many) {
    const kind = (
      [
        'stall',
        'stall',
        'stall',
        'stall',
        'stall',
        'ship',
        'ship',
        'ship',
        'person',
        'person',
        'person',
      ] as const
    )[whole(0, 11)];
    // The longer ago it was, the less of it there is.
    const day = Math.floor(YEARS * (0.4 + 0.6 * Math.max(share(), share())) * DAYS_A_YEAR);
    if (kind === 'stall') put(kind, day + 0.25, between(0.3, 0.5), [between(-30, 30), between(-25, 25)], 3);
    if (kind === 'ship')
      put(
        kind,
        day + share(),
        1 + 20 * share() * share(),
        [between(-300, 300), between(-520, -500)],
        between(12, 30),
      );
    if (kind === 'person')
      put(kind, day + between(0.3, 0.6), between(0.02, 0.12), [between(-60, 60), between(-50, 50)], 1.7);
  }
  return all;

  /** Builds on a lot from the day on which the town has reached it, one house after another until the present. */
  function build(at: number, [east, north]: Spot): void {
    for (let day = settled(at) * DAYS_A_YEAR; day < YEARS * DAYS_A_YEAR; ) {
      const year = day / DAYS_A_YEAR;
      const usual = year > BUSIEST.from && year < BUSIEST.to ? 25 : 60;
      const days = usual * between(0.3, 1.7) * DAYS_A_YEAR;
      put('house', day, days, [east, north], between(8, 15));
      if (whole(0, 2) === 0) {
        const lasts = days * between(0.1, 0.4);
        put('shed', day + (days - lasts) * share(), lasts, [east + 8, north + 4], between(4, 6));
      }
      // Now and then a lot lies bare for a while. Otherwise the next house begins in the very instant that this one ends.
      day += days + (whole(0, 3) === 0 ? between(10, 1_000) : 0);
    }
  }
  function settled(at: number): number {
    const next = LOTS.findIndex(({ many }) => many > at);
    const [before, after] = [LOTS[Math.max(0, next - 1)], LOTS[next]] as const;
    if (!before || !after || before === after) return share();
    return before.year + ((after.year - before.year) * (at - before.many)) / (after.many - before.many);
  }
  /** The lots of the town, the ones near the middle first. They lie along streets, and not quite in line. */
  function lots(many: number): Spot[] {
    const all = Array.from({ length: 121 * 121 }, (_, at): Spot => {
      const [column, row] = [(at % 121) - 60, Math.floor(at / 121) - 60];
      const [streets, lanes] = [Math.floor(column / 6), Math.floor(row / 2)];
      return [column * 16 + streets * 4 + between(0, 3), row * 14 + lanes * 8 + between(0, 2)];
    });
    const far = new Map(all.map((lot) => [lot, (lot[0] * lot[0] + 2 * lot[1] * lot[1]) * between(0.7, 1.4)]));
    return all.sort((a, b) => (far.get(a) as number) - (far.get(b) as number)).slice(0, many);
  }
  function roundTheMiddle(reach: number): Spot {
    for (;;) {
      const [east, north] = [between(-reach, reach), between(-reach, reach)];
      if (east * east + north * north < reach * reach) return [east, north];
    }
  }
}

type Kind = 'house' | 'shed' | 'great' | 'tree' | 'rock' | 'stall' | 'ship' | 'person';

const KINDS: Readonly<Record<Kind, { readonly models: number; readonly sure: Sureness }>> = {
  house: { models: 6, sure: 'worked out' },
  shed: { models: 2, sure: 'made up' },
  great: { models: 1, sure: 'measured' },
  tree: { models: 5, sure: 'example' },
  rock: { models: 3, sure: 'measured' },
  stall: { models: 4, sure: 'example' },
  ship: { models: 3, sure: 'disputed' },
  person: { models: 8, sure: 'made up' },
};

/** A length as a building holds it, in steps of 1/32 m. */
function inSteps(length: number): number {
  return Math.round(length * 32) / 32;
}

/** The page of a model that nobody has made. */
function modelOf(kind: Kind, at: number): PageLink {
  const place = Object.keys(KINDS).indexOf(kind) * 16 + at;
  return { page: place.toString(16).padStart(32, 'f'), bytes: 1_000 + place };
}

/** How large all houses count as in the town below, and how large what stands in for one is, in metres. */
export const HOUSE = 9;
const STAND_IN = 64;
const STONE = 0.25;

/** What stands in for a house has the number of the house and so much more, and its stone twice as much more. */
export const FURTHER = TOWNSFOLK;

/** The houses of a town, with a solid that stands in for each until that is out itself. By each house lies a stone. */
export function withStandIns(town: readonly InTown[]): readonly InTown[] {
  return town.flatMap((one) => {
    if (!one.shape) return [];
    const under = (number: number) => ({ number, own: one.own.map((_, byte) => number / 256 ** byte) });
    return [
      { ...one, size: HOUSE },
      { ...one, ...under(one.number + FURTHER), size: STAND_IN, reach: STAND_IN, standsFor: HOUSE },
      { ...one, ...under(one.number + 2 * FURTHER), size: STONE, reach: STONE },
    ];
  });
}

/** The town as the cook is given it. */
export function townCarried(standing: readonly Standing[]): Carried {
  return {
    of: 'block:town/ball',
    radius: RADIUS,
    plate: 'none',
    standing,
    join: joined,
  };
}

/**
 * A city of 40 by 40 km, with the lives of the town. Nearly all of it is large, and each thing in it is a copy of a model of
 * its own. So the pages of the directory for its wide tiles are cut by date, and those for its narrow ones are not.
 */
export function wideCity(): readonly InTown[] {
  const whole = randomWholes(158n);
  return townsfolk(12_000).map(({ shape: _, ...one }): InTown => {
    const spot = [whole(-20_000, 20_000), whole(-20_000, 20_000)] as const;
    const size = one.number % 10 === 0 ? 5 : 80;
    const model = { page: one.number.toString(16).padStart(32, 'f'), bytes: 100 };
    return { ...one, spot, way: wayTo(spot), size, reach: 1.25 * size, model };
  });
}
