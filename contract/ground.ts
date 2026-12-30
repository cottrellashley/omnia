import { type OfAnyKind, ofAnyKind, substance } from './any-part.ts';
import { type Bridge, bridge } from './bridges.ts';
import { type Building, building, type Style, styles, withStyles } from './buildings.ts';
import { withCommas } from './checked.ts';
import { type Sureness, sureness } from './evidence.ts';
import { lengthOf } from './footprints.ts';
import { type GroundCrowd, groundCrowd } from './ground-crowds.ts';
import { patch } from './patch.ts';
import { metres } from './places.ts';
import { type Offset, offset } from './plane.ts';
import {
  andThen,
  eachNamed,
  type Given,
  inside,
  list,
  name,
  number,
  oneForm,
  oneOf,
  optional,
  type Path,
  type Reader,
  record,
  say,
} from './reading.ts';
import type { Terms } from './release.ts';
import { compareDates } from './time/dates.ts';
import type { DateWithDoubt } from './time/given.ts';
import { type Life, lifeOnGround } from './time/life.ts';

/*
 * A piece of ground, as it is seen from close by: how high it lies, what covers it, and what is built on it.
 *
 * It belongs to a thing that lies on the ground of a body, such as a town, and the place of that thing is its middle.
 * All of it is told in metres from there (`plane.ts`). It goes with the plate that carries its thing.
 */
export interface Ground extends OfAnyKind<'ground'> {
  /** How wide it is, in metres. It is round. */
  readonly across: number;
  /** Width in metres on finding a name, when the first view should be inside the survey. */
  readonly arrival?: number;
  /** The way that is up in every picture of it, in degrees from the north of its middle toward east (`tilt.ts`). */
  readonly heading: number;
  /** The size in metres of the smallest thing that its layers show. */
  readonly detail: number;
  /** Without them it is flat, at the height of its thing. */
  readonly heights?: Heights;
  /** What covers it, from the lowest layer to the highest. Where none lies, the maps of the body show. */
  readonly layers: readonly GroundLayer[];
  /** What the buildings on it have in common, and the buildings. */
  readonly styles: readonly Style[];
  readonly buildings: readonly Building[];
  /** What the parts are made of that everything of a sort has, whatever its style. Without it, nobody knows. */
  readonly parts: readonly PartMadeOf[];
  /** Without this, every building comes out by itself, and a picture of a whole city shows only the large ones. */
  readonly clusters?: Clusters;
  /** The ways that go over it, on a deck of their own. */
  readonly bridges: readonly Bridge[];
  /** What is there by the many: its trees, its cars, its boats and its people. */
  readonly crowds: readonly GroundCrowd[];
}

/**
 * How the houses of a town are put together for a picture that is too wide to show each of them. Those that stand close to
 * one another are one cluster: a single solid with a flat roof, as high as they are on average, and in their colours.
 */
export interface Clusters {
  /** Two buildings with no more than so many metres between them belong to one cluster. */
  readonly gaps: number;
  /** A building whose walls are higher than this, in metres, is in no cluster and always stands by itself. */
  readonly upTo: number;
  /**
   * The buildings of all clusters come out as if each of them were so many metres large. So a town goes over from its
   * clusters to its houses at one width, and nowhere is a place left empty.
   */
  readonly size: number;
}

/**
 * What a part is made of that everything of a sort has: the pane of any window, or the tank on any roof. The kit says which
 * there are, because it draws them.
 */
export interface PartMadeOf {
  readonly name: string;
  readonly material: string;
  /** Which of its states that is in. Without this, it is in the first one of its record. */
  readonly state?: string;
}

export const partMadeOf = record<PartMadeOf>({
  name,
  material: substance('Where nobody knows what a part is made of, leave the part out.'),
  state: optional(name),
});

/** Heights at even steps both ways, in metres above the ball of the body. Between them the ground goes over smoothly. */
export interface Heights {
  /** How far one lies from the next, in metres. */
  readonly apart: number;
  /** The rows from north to south, each from west to east. The middle of them all is the middle of the ground. */
  readonly rows: readonly (readonly number[])[];
}

export interface GroundLayer {
  readonly name: string;
  readonly look: string;
  /** Whether every view shows it, or only a view that names it among its layers. */
  readonly shown: 'always' | 'when asked';
  readonly material?: string;
  /** Which of its states that is in, wherever a shape does not say otherwise. */
  readonly state?: string;
  readonly shapes: readonly GroundShape[];
}

/** A piece of a layer: all that lies inside a line, or a way of some width, such as a road. */
export type GroundShape = Patch | Way;

interface Lasting {
  /** Whether the line goes round its corners smoothly, as a shore does, or bends in each of them. */
  readonly bends: 'smoothly' | 'sharply';
  /** When it is there. Without this, for as long as the ground is. */
  readonly life?: Life;
  /**
   * Which state the material of the layer is in here. So a pond can freeze: its ice takes over on the date on which its
   * water ends. What is there at one date is all in one state.
   */
  readonly state?: string;
  /** How sure it is, where that differs from what the evidence of the ground says of its layers. */
  readonly sure?: Sureness;
}

export interface Patch extends Lasting {
  readonly outline: readonly Offset[];
}

export interface Way extends Lasting {
  readonly along: readonly Offset[];
  /** Its width in metres. */
  readonly width: number;
}

/** No layer goes by these, because the pages of a ground call something else so. */
const TAKEN = ['heights', 'sky'];

export function groundShape(terms: Terms): Reader<GroundShape> {
  const lasting = {
    bends: optional(oneOf('smoothly', 'sharply'), 'sharply'),
    life: optional(lifeOnGround(terms)),
    state: optional(name),
    sure: optional(sureness),
  };
  return oneForm<GroundShape>({
    outline: record<Patch>({ outline: patch, ...lasting }),
    along: record<Way>({ along: list(offset, 2), width: metres, ...lasting }),
  });
}

export function ground(terms: Terms): Reader<Ground> {
  const layer = record<GroundLayer>({
    name: andThen(name, (name, given) => {
      if (!TAKEN.includes(name)) return name;
      return say(given, `The name "${name}" is taken in every ground. Give this layer another.`);
    }),
    look: name,
    shown: optional(oneOf('always', 'when asked'), 'always'),
    material: optional(substance('Where a layer is made of nothing, leave "material" out.')),
    state: optional(name),
    // Without any here, all of them come with further recipes of this ground (`more-ground.ts`).
    shapes: optional(list(groundShape(terms)), []),
  });
  const fields = record<Ground>({
    ...ofAnyKind('ground', terms, 'heights', 'layers', 'buildings', 'bridges', 'crowds'),
    name: (given) => {
      if (given.value === undefined) return 'ground';
      return say(given, 'A thing has one ground, so it goes by no name of its own. Leave the "name" out.');
    },
    across: metres,
    arrival: optional(metres),
    heading: optional(
      number('degrees, from 0 up to 360', (angle) => angle >= 0 && angle < 360),
      0,
    ),
    detail: metres,
    heights: optional(heights),
    layers: optional(eachNamed(andThen(layer, inOneState), 0), []),
    styles: optional(styles, []),
    buildings: optional(list(building(terms), 0), []),
    parts: optional(eachNamed(partMadeOf, 0), []),
    clusters: optional(record<Clusters>({ gaps: metres, upTo: metres, size: metres })),
    bridges: optional(eachNamed(bridge(terms), 0), []),
    crowds: optional(eachNamed(groundCrowd(terms), 0), []),
  });
  return andThen(fields, (ground, given) => {
    withStyles(ground.buildings, ground.styles, given);
    inMetres(ground.detail, ground, given);
    withinReach(ground.across, ground, given);
    overAllOfIt(ground, given);
    return ground;
  });
}

const heights: Reader<Heights> = andThen(
  record<Heights>({
    apart: metres,
    rows: list(
      list(
        number('metres above the ball of the body', () => true),
        2,
      ),
      2,
    ),
  }),
  (heights, given) => {
    const across = heights.rows[0]?.length;
    const other = heights.rows.findIndex((row) => row.length !== across);
    if (other < 0) return heights;
    return say(
      inside(given, 'rows', other),
      `This row holds ${heights.rows[other]?.length} heights, and the first holds ${across}. Give each row as many.`,
    );
  },
);

/** Refuses a layer that would be in two states at one date, because its pages tell one for all of it. */
function inOneState(layer: GroundLayer, given: Given): GroundLayer {
  for (const { at, said } of statesAtOnce(layer)) say(inside(given, 'shapes', at), said);
  return layer;
}

/** Every shape of a layer that is there at the same time as another in a different state. */
export function* statesAtOnce(
  layer: Pick<GroundLayer, 'state' | 'shapes'>,
): Generator<{ readonly at: number; readonly said: string }> {
  const { state: usual, shapes } = layer;
  if (shapes.every(({ state }) => state === undefined)) return;
  const inOrder = [...shapes.entries()].sort(([, { life: one }], [, { life: other }]) => {
    if (!one || !other) return Number(one !== undefined) - Number(other !== undefined);
    return compareDates(one.start.date, other.start.date);
  });
  // Of all that came before in one state, only what lasts longest can still be there.
  const lasts = new Map<string | undefined, Life | undefined>();
  for (const [at, { state = usual, life }] of inOrder) {
    for (const [other, until] of lasts) {
      if (other === state || (until?.end && life && compareDates(until.end.date, life.start.date) <= 0))
        continue;
      // Which state is the first one stands in the record of the material, and that is not known here.
      const same =
        state === undefined || other === undefined
          ? ' Where both are meant to be in one, name it for both.'
          : '';
      const said = `Something else in this layer is there at the same time in ${inWords(other)}, and this is in ${inWords(state)}. A layer is in one state at a date. Give this a layer of its own, or correct the dates.${same}`;
      yield { at, said };
    }
    const longest = lasts.get(state);
    const isLonger = !lasts.has(state) || (longest?.end && (!life?.end || isLater(life.end, longest.end)));
    if (isLonger) lasts.set(state, life);
  }
}

function inWords(state: string | undefined): string {
  return state === undefined ? 'the first state of its material' : `the state "${state}"`;
}

function isLater(one: DateWithDoubt, other: DateWithDoubt): boolean {
  return compareDates(one.date, other.date) > 0;
}

/** Nobody builds a house that is not even so long, in metres. */
const SHORTEST = 0.1;

/**
 * Refuses corners that are given in degrees, as a longitude and a latitude. Maps of the web have them so. Read as metres,
 * a whole town would be as small as a coin.
 */
export function inMetres(detail: number, { layers, buildings }: OnGround, given: Given): void {
  const advice =
    'A place on a ground is [east, north] in metres from its middle, and not a longitude and a latitude.';
  const small = buildings.flatMap(({ outline }, at) => (lengthOf(outline) < SHORTEST ? [at] : []));
  const [first] = small;
  if (first !== undefined) {
    const long = lengthOf(buildings[first]?.outline ?? []).toPrecision(2);
    const others = small.length > 1 ? `, one of ${withCommas(small.length)} here that are as small` : '';
    say(inside(given, 'buildings', first, 'outline'), `This building is ${long} m long${others}. ${advice}`);
  }
  for (const [at, { shapes }] of layers.entries()) {
    // A map that is cut at the edge of a ground may keep a speck of something. So this asks for the longest of them.
    const longest = shapes.reduce((most, shape) => {
      return Math.max(most, lengthOf('outline' in shape ? shape.outline : shape.along));
    }, 0);
    if (shapes.length === 0 || longest >= Math.min(SHORTEST, detail)) continue;
    const said = `Nothing in this layer is longer than ${longest.toPrecision(2)} m. ${advice}`;
    say(inside(given, 'layers', at, 'shapes'), said);
  }
}

/** Refuses what lies outside of the ground that it is told of. */
export function withinReach(across: number, told: OnGround, given: Given): void {
  const reach = across / 2;
  for (const { at, path } of placesIn(told)) {
    const far = Math.sqrt(at[0] * at[0] + at[1] * at[1]);
    if (far <= reach) continue;
    say(
      inside(given, ...path),
      `This place lies ${Math.round(far)} m from the middle, and the ground reaches ${reach} m. Move it, or give a wider ground.`,
    );
  }
}

/** Refuses heights that do not reach over all of the ground. */
function overAllOfIt({ across, heights }: Ground, given: Given): void {
  if (!heights) return;
  const { apart, rows } = heights;
  for (const [field, count] of [
    ['rows', rows.length],
    ['heights in a row', rows[0]?.length ?? 0],
  ] as const) {
    if ((count - 1) * apart >= across) continue;
    say(
      inside(given, 'heights', 'rows'),
      `The ${count} ${field} reach over ${(count - 1) * apart} m, and the ground is ${across} m wide. Give more of them.`,
    );
  }
}

/** What a recipe lays on a ground. */
interface OnGround {
  readonly layers: readonly Pick<GroundLayer, 'shapes'>[];
  readonly buildings: readonly Building[];
  readonly bridges: readonly Bridge[];
  readonly crowds: readonly Pick<GroundCrowd, 'groups'>[];
}

/** Every place that is named on a ground, with the way to it. */
function* placesIn({
  layers,
  buildings,
  bridges,
  crowds,
}: OnGround): Generator<{ readonly at: Offset; readonly path: Path }> {
  for (const [l, { shapes }] of layers.entries()) {
    for (const [s, shape] of shapes.entries()) {
      const [field, line] = 'outline' in shape ? ['outline', shape.outline] : ['along', shape.along];
      for (const [p, at] of line.entries())
        yield { at, path: ['layers', l, 'shapes', s, field as string, p] };
    }
  }
  for (const [b, { outline }] of buildings.entries()) {
    for (const [p, at] of outline.entries()) yield { at, path: ['buildings', b, 'outline', p] };
  }
  for (const [b, { along }] of bridges.entries()) {
    for (const [p, { at }] of along.entries()) yield { at, path: ['bridges', b, 'along', p, 'at'] };
  }
  for (const [c, { groups }] of crowds.entries()) {
    for (const [g, group] of groups.entries()) {
      const path = ['crowds', c, 'groups', g];
      if ('along' in group) {
        for (const [p, at] of group.along.entries()) yield { at, path: [...path, 'along', p] };
        continue;
      }
      if ('within' in group) {
        for (const [p, at] of group.within.entries()) yield { at, path: [...path, 'within', p] };
        continue;
      }
      for (const [p, [east, north]] of group.stand.entries()) {
        yield { at: [east, north], path: [...path, 'stand', p] };
      }
    }
  }
}

/** Over this share of its width, on every side, a piece of ground goes over to the ball round it. */
export const EDGE = 0.1;

/**
 * How high a piece of ground lies at a place as every picture shows it, in metres above the ball. One without heights lies
 * at the height of its thing. Toward its edge, each goes over to the ball, and beyond that it is the ball.
 */
export function heightShownAt(
  { across, heights }: Pick<Ground, 'across' | 'heights'>,
  ofThing: number,
  [east, north]: Offset,
): number {
  const inward = (across / 2 - Math.sqrt(east * east + north * north)) / (across * EDGE);
  if (inward <= 0) return 0;
  return softly(inward) * (heights ? heightAt(heights, [east, north]) : ofThing);
}

/** From 0 up to 1, with no bend at either end. */
function softly(share: number): number {
  return share >= 1 ? 1 : share * share * (3 - 2 * share);
}

/**
 * How high the heights of a recipe lie at a place, in metres above the ball. Between four heights it goes over smoothly, by
 * the curve that comes through each of them (Catmull and Rom, 1974). Past the last row it keeps on level.
 */
export function heightAt({ apart, rows }: Heights, [east, north]: Offset): number {
  const [lastRow, lastColumn] = [rows.length - 1, (rows[0]?.length ?? 1) - 1];
  const [column, row] = [east / apart + lastColumn / 2, lastRow / 2 - north / apart];
  const [left, top] = [Math.floor(column), Math.floor(row)];
  const [toRight, toBottom] = [column - left, row - top];
  // The cook asks this many million times for one city, so it goes by plain counts, and works out each share once.
  const [first, second] = [partOfFour(0, toRight), partOfFour(1, toRight)];
  const [third, fourth] = [partOfFour(2, toRight), partOfFour(3, toRight)];
  const [before, from] = [within(left - 1, lastColumn), within(left, lastColumn)];
  const [to, after] = [within(left + 1, lastColumn), within(left + 2, lastColumn)];
  let height = 0;
  for (let r = 0; r < 4; r += 1) {
    const held = rows[within(top - 1 + r, lastRow)] as readonly number[];
    const along =
      first * (held[before] as number) +
      second * (held[from] as number) +
      third * (held[to] as number) +
      fourth * (held[after] as number);
    height += partOfFour(r, toBottom) * along;
  }
  return height;
}

function within(at: number, last: number): number {
  return Math.min(last, Math.max(0, at));
}

/** How much one of four numbers in a row counts at a share of the way from the second to the third. */
export function partOfFour(which: number, share: number): number {
  const [square, cube] = [share * share, share * share * share];
  if (which === 0) return (2 * square - cube - share) / 2;
  if (which === 1) return (3 * cube - 5 * square + 2) / 2;
  if (which === 2) return (4 * square - 3 * cube + share) / 2;
  return (cube - square) / 2;
}
