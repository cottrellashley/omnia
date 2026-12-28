import {
  andThen,
  list,
  number,
  oneOf,
  optional,
  type Reader,
  record,
  refuse,
  say,
  text,
} from '../../contract/reading.ts';

/*
 * What is known of a region: how it is today, and whatever somebody has told of other dates.
 *
 * All places are metres to the east and to the north of the middle of the region. A date is a year with a fraction. The
 * dated facts may be few. Whatever they leave open, the rules fill in.
 */

export type Point = readonly [x: number, y: number];
/** Two numbers between which the true one lies. */
export type Span = readonly [least: number, most: number];
export type Box = readonly [west: number, south: number, east: number, north: number];
export type Line = readonly Point[];
/** A line round something, with each corner once. */
export type Ring = readonly Point[];
/** Amounts at the few dates at which they are known, from the first to the last. */
export type Known = readonly (readonly [year: number, amount: number])[];

/** The outline of something, and the holes in it. */
export interface Area {
  readonly ring: Ring;
  readonly holes?: readonly Ring[];
}

/** A stretch of land whose people were counted together, such as an island or a county. */
export interface Land {
  readonly name: string;
  readonly areas: readonly Area[];
  readonly people: Known;
  /** Where a map or a study has measured how much was built up. Without it, that follows from the people. */
  readonly hectaresBuiltUp?: Known;
  readonly hectaresFarmed?: Known;
}

/** A place that people settled, and that grew. */
export interface Town {
  readonly name: string;
  readonly land: string;
  readonly at: Point;
  readonly from: number;
  /** How fast it grew beside the largest town of the region, which has 1. */
  readonly pull: number;
  /** A line inside which all was built up before anything outside of it was, as within a wall. */
  readonly limit?: Ring;
}

/** A building of today. */
export interface Building {
  readonly id: string;
  readonly ring: Ring;
  /** In metres, or 0 where nobody has given it. */
  readonly height: number;
  /** The years between which it was put up, where they are known. */
  readonly built?: Span;
}

/** What a street is for. Houses stand along all but the first and the last. */
export type Sort = 'motorway' | 'main road' | 'road' | 'small road' | 'street' | 'back way';

/** A stretch of a street of today, of no more than 300 metres. */
export interface Way {
  readonly id: string;
  readonly sort: Sort;
  readonly line: Line;
  readonly bridge?: boolean;
  /** When it was opened, where that is known. */
  readonly opened?: number;
}

/** Ground that was water once. */
export interface MadeGround extends Area {
  readonly made: Span;
  /** All of it was filled in one go. Without this it grew outward from the older land, one owner after another. */
  readonly inOneGo?: boolean;
}

/** A line along which ships could lie, in the years in which it was the shore. */
export interface Shore {
  readonly line: Line;
  readonly from: number;
  readonly to?: number;
}

/** Something that is gone, and that is known by its name. */
export interface Lost extends Area {
  readonly name: string;
  readonly from: number;
  readonly to: number;
}

/** A fire takes a share of the houses inside its line, and people build again after some years. */
export interface Fire {
  readonly ring: Ring;
  readonly at: number;
  readonly share: number;
  readonly again: Span;
}

/** All that stood inside a line was taken down within some years, and nothing was built there until a later one. */
export interface Clearing {
  readonly ring: Ring;
  readonly at: number;
  readonly takes: number;
  readonly until: number;
  /** When its streets were opened again. */
  readonly streets: number;
}

/** All that is known of a region, but for its buildings and its streets, which lie in squares of their own. */
export interface Region {
  readonly name: string;
  readonly box: Box;
  /** How wide a square of the work is, in metres. */
  readonly square: number;
  readonly today: number;
  readonly lands: readonly Land[];
  readonly towns: readonly Town[];
  readonly water: readonly Area[];
  /** Parks, graveyards, airfields and the like of today, where no houses are looked for. */
  readonly open: readonly Area[];
  readonly made: readonly MadeGround[];
  readonly shores: readonly Shore[];
  readonly lost: readonly Lost[];
  readonly fires: readonly Fire[];
  readonly clearings: readonly Clearing[];
}

/** What a square of the region holds today. A building is in the square that its middle lies in. */
export interface Square {
  readonly buildings: readonly Building[];
}

/** The number of a year, with a fraction for the day in it. */
export const year = number(
  'the number of a year, as in 1845 or 1911.23',
  (value) => value > -1e5 && value < 1e4,
);
export const amount = number('a number that is not below 0', (value) => value >= 0);
const share = number('a share between 0 and 1', (value) => value >= 0 && value <= 1);
const yesOrNo: Reader<boolean> = (given) =>
  typeof given.value === 'boolean' ? given.value : refuse(given, 'Give true or false.');

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isPlace = (value: unknown): value is Point =>
  Array.isArray(value) && value.length === 2 && isNumber(value[0]) && isNumber(value[1]);

/** Reads places in a row. A region has millions of them, so they are looked at as they lie, and not one by one. */
const places =
  (least: number): Reader<readonly Point[]> =>
  (given) => {
    const { value } = given;
    if (Array.isArray(value) && value.length >= least && value.every(isPlace)) return value;
    return refuse(given, `Give ${least} places or more, each as [metres to the east, metres to the north].`);
  };

export const point: Reader<Point> = (given) =>
  isPlace(given.value)
    ? given.value
    : refuse(given, 'Give a place, as [metres to the east, metres to the north].');
const line: Reader<Line> = places(2);
const ring: Reader<Ring> = places(3);

/** Reads two numbers of which the second is not the smaller one. */
export const span: Reader<Span> = (given) => {
  const { value } = given;
  if (Array.isArray(value) && value.length === 2 && value.every(isNumber)) {
    const [least, most] = value as unknown as Span;
    if (least <= most) return [least, most];
  }
  return refuse(given, 'Give two numbers, the smaller one first, as in [4, 6].');
};

/** Reads amounts by year. */
export const known: Reader<Known> = (given) => {
  const { value } = given;
  const rows = Array.isArray(value) ? value : [];
  if (
    rows.length === 0 ||
    !rows.every((row) => Array.isArray(row) && row.length === 2 && row.every(isNumber))
  )
    return refuse(given, 'Give amounts by year, as in [[1800, 60515], [1850, 515547]].');
  const years = (rows as unknown as Known).map(([when]) => when);
  const late = years.findIndex((when, at) => at > 0 && when <= (years[at - 1] as number));
  if (late < 0) return rows as unknown as Known;
  return say(
    given,
    `${given.called} tells the year ${years[late]} after ${years[late - 1]}. Give the years in order, each once.`,
  );
};

const box: Reader<Box> = (given) => {
  const { value } = given;
  if (Array.isArray(value) && value.length === 4 && value.every(isNumber)) {
    const [west, south, east, north] = value as unknown as Box;
    if (west < east && south < north) return [west, south, east, north];
  }
  return refuse(given, 'Give the four sides of a box, as [west, south, east, north], in metres.');
};

const holes = optional(list(ring, 0));

const land = record<Land>({
  name: text,
  areas: list(record<Area>({ ring, holes })),
  people: known,
  hectaresBuiltUp: optional(known),
  hectaresFarmed: optional(known),
});

const town = record<Town>({
  name: text,
  land: text,
  at: point,
  from: year,
  pull: number('a number above 0 and up to 1', (value) => value > 0 && value <= 1),
  limit: optional(ring),
});

const area = record<Area>({ ring, holes });

export const region: Reader<Region> = andThen(
  record<Region>({
    name: text,
    box,
    square: number('a number of metres above 0', (value) => value > 0),
    today: year,
    lands: list(land),
    towns: list(town),
    water: list(area, 0),
    open: list(area, 0),
    made: list(record<MadeGround>({ ring, holes, made: span, inOneGo: optional(yesOrNo) }), 0),
    shores: list(record<Shore>({ line, from: year, to: optional(year) }), 0),
    lost: list(record<Lost>({ name: text, ring, holes, from: year, to: year }), 0),
    fires: list(record<Fire>({ ring, at: year, share, again: span }), 0),
    clearings: list(record<Clearing>({ ring, at: year, takes: amount, until: year, streets: year }), 0),
  }),
  (told, given) => {
    const names = told.lands.map(({ name }) => name);
    const alone = told.towns.find(({ land }) => !names.includes(land));
    if (!alone) return told;
    return say(
      given,
      `The town "${alone.name}" lies on the land "${alone.land}", and no land has that name. The lands are ${names.join(', ')}.`,
    );
  },
);

const SORTS: readonly Sort[] = ['motorway', 'main road', 'road', 'small road', 'street', 'back way'];

/** The streets of a region. */
export const ways: Reader<readonly Way[]> = list(
  record<Way>({
    id: text,
    sort: oneOf(...SORTS),
    line,
    bridge: optional(yesOrNo),
    opened: optional(year),
  }),
  0,
);

/** The buildings of a square. There may be a million in all, so each is looked at once and quickly. */
export const square: Reader<Square> = (given) => {
  const { buildings } = (given.value ?? {}) as { buildings?: unknown };
  if (!Array.isArray(buildings)) return refuse(given, 'Give a record with "buildings", which is a list.');
  const wrong = buildings.findIndex((one) => !isBuilding(one));
  if (wrong < 0) return { buildings };
  return say(
    given,
    `Building ${wrong + 1} is no building. Give each an "id", a "ring" of 3 places or more, a "height" in metres that is 0 where nobody knows it, and "built" as two years where they are known.`,
  );
};

function isBuilding(value: unknown): value is Building {
  const { id, ring, height, built } = (value ?? {}) as Record<string, unknown>;
  return (
    typeof id === 'string' &&
    Array.isArray(ring) &&
    ring.length >= 3 &&
    ring.every(isPlace) &&
    isNumber(height) &&
    height >= 0 &&
    (built === undefined || (Array.isArray(built) && built.length === 2 && built.every(isNumber)))
  );
}
