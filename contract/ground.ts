import { type OfAnyKind, ofAnyKind, substance } from './any-part.ts';
import { type Building, building, type Style, styles, withStyles } from './buildings.ts';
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
import { type Life, life } from './time/life.ts';

/*
 * A piece of ground, as it is seen from close by: how high it lies, what covers it, and what is built on it.
 *
 * It belongs to a thing that lies on the ground of a body, such as a town, and the place of that thing is its middle.
 * All of it is told in metres from there (`plane.ts`). It goes with the plate that carries its thing.
 */
export interface Ground extends OfAnyKind<'ground'> {
  /** How wide it is, in metres. It is round. */
  readonly across: number;
  /** The way that is up in every picture of it, in degrees from north toward east. */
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
  /** How all its buildings show as one, where they do. */
  readonly builtUp?: BuiltUp;
}

/**
 * One shape for all that is built. It shows from afar, where a building is too small to see, and at a pace at which none
 * could be watched. The cook works it out from the plans and the years of the buildings, for all dates at once.
 */
export interface BuiltUp {
  readonly look: string;
  /** Where two buildings stand no further apart than this, in metres, the ground between them belongs to it. */
  readonly gaps: number;
}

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
  readonly shapes: readonly GroundShape[];
}

/** A piece of a layer: all that lies inside a line, or a way of some width, such as a road. */
export type GroundShape = Patch | Way;

interface Lasting {
  /** Whether the line goes round its corners smoothly, as a shore does, or bends in each of them. */
  readonly bends: 'smoothly' | 'sharply';
  /** When it is there. Without this, for as long as the ground is. */
  readonly life?: Life;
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

export function ground(terms: Terms): Reader<Ground> {
  const lasting = { bends: optional(oneOf('smoothly', 'sharply'), 'sharply'), life: optional(life(terms)) };
  const layer = record<GroundLayer>({
    name: andThen(name, (name, given) => {
      if (!TAKEN.includes(name)) return name;
      return say(given, `The name "${name}" is taken in every ground. Give this layer another.`);
    }),
    look: name,
    shown: optional(oneOf('always', 'when asked'), 'always'),
    material: optional(substance('Where a layer is made of nothing, leave "material" out.')),
    shapes: list(
      oneForm<GroundShape>({
        outline: record<Patch>({ outline: list(offset, 3), ...lasting }),
        along: record<Way>({ along: list(offset, 2), width: metres, ...lasting }),
      }),
    ),
  });
  const fields = record<Ground>({
    ...ofAnyKind('ground', terms, 'heights', 'layers', 'buildings'),
    name: (given) => {
      if (given.value === undefined) return 'ground';
      return say(given, 'A thing has one ground, so it goes by no name of its own. Leave the "name" out.');
    },
    across: metres,
    heading: optional(
      number('degrees, from 0 up to 360', (angle) => angle >= 0 && angle < 360),
      0,
    ),
    detail: metres,
    heights: optional(heights),
    layers: optional(eachNamed(layer, 0), []),
    styles: optional(styles, []),
    buildings: optional(list(building(terms), 0), []),
    builtUp: optional(record<BuiltUp>({ look: name, gaps: metres })),
  });
  return andThen(fields, (ground, given) => {
    withStyles(ground.buildings, ground.styles, given);
    withShape(ground, given);
    withinIt(ground, given);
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

/** On a ground that is so many times as wide as the gaps, the grid for the shape of all that is built is still small. */
const MOST_GAPS_ACROSS = 4096;

/** Refuses a shape of all that is built where nothing is, or where its grid would be too fine for so wide a ground. */
function withShape({ across, buildings, builtUp }: Ground, given: Given): void {
  if (!builtUp) return;
  if (buildings.length === 0) {
    say(
      inside(given, 'built up'),
      'Nothing is built on this ground, so it has no such shape. Leave "built up" out, or give the "buildings".',
    );
  }
  const least = across / MOST_GAPS_ACROSS;
  if (builtUp.gaps >= least) return;
  say(
    inside(given, 'built up', 'gaps'),
    `This is too fine for a ground ${across} m wide. Give gaps of ${least.toPrecision(2)} m or more.`,
  );
}

/** Refuses what lies outside of the ground that it is told of, and heights that do not reach over all of it. */
function withinIt({ across, heights, layers, buildings }: Ground, given: Given): void {
  const reach = across / 2;
  for (const { at, path } of placesIn(layers, buildings)) {
    const far = Math.sqrt(at[0] * at[0] + at[1] * at[1]);
    if (far <= reach) continue;
    say(
      inside(given, ...path),
      `This place lies ${Math.round(far)} m from the middle, and the ground reaches ${reach} m. Move it, or give a wider ground.`,
    );
  }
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

/** Every place that a ground names, with the way to it. */
function* placesIn(
  layers: readonly GroundLayer[],
  buildings: readonly Building[],
): Generator<{ readonly at: Offset; readonly path: Path }> {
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
}

/**
 * How high a piece of ground lies at a place, in metres above the ball. Between four heights it goes over smoothly, by
 * the curve that comes through each of them (Catmull and Rom, 1974). Past the last row it keeps on level.
 */
export function heightAt({ apart, rows }: Heights, [east, north]: Offset): number {
  const [lastRow, lastColumn] = [rows.length - 1, (rows[0]?.length ?? 1) - 1];
  const [column, row] = [east / apart + lastColumn / 2, lastRow / 2 - north / apart];
  const [left, top] = [Math.floor(column), Math.floor(row)];
  const [toRight, toBottom] = [column - left, row - top];
  let height = 0;
  // The cook asks this a few million times for one city, so it goes by plain counts.
  for (let r = 0; r < 4; r += 1) {
    const held = rows[Math.min(lastRow, Math.max(0, top - 1 + r))] as readonly number[];
    let along = 0;
    for (let c = 0; c < 4; c += 1) {
      along += part(c, toRight) * (held[Math.min(lastColumn, Math.max(0, left - 1 + c))] as number);
    }
    height += part(r, toBottom) * along;
  }
  return height;
}

/** How much one of four numbers in a row counts at a share of the way from the second to the third. */
function part(which: number, share: number): number {
  const [square, cube] = [share * share, share * share * share];
  if (which === 0) return (2 * square - cube - share) / 2;
  if (which === 1) return (3 * cube - 5 * square + 2) / 2;
  if (which === 2) return (4 * square - 3 * cube + share) / 2;
  return (cube - square) / 2;
}
