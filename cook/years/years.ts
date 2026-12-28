import type { TileEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { CarrierOutside, LayerOutside, MapOutside } from '../../contract/outside.ts';
import { tilesUnder } from '../../contract/pages.ts';
import type { Body } from '../../contract/parts.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { compassAt, type Offset, pairOf, wayTo } from '../../contract/plane.ts';
import type { Release } from '../../contract/release.ts';
import type { Thing } from '../../contract/things.ts';
import { levelFor, type Tile } from '../../contract/tiles.ts';
import { compareDates, type ExactDate, type Stretch } from '../../contract/time/dates.ts';
import { type Notches, notchAt } from '../../contract/time/notches.ts';
import { BUILT_UP } from '../../contract/years.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Block } from '../block.ts';
import { circleRound } from '../globe/circle.ts';
import type { Made } from '../made.ts';
import { GLOBE } from '../map/drawing.ts';
import { pageBelow, type TilePage, wordOf } from '../map/entries.ts';
import { stretchOf } from '../map/keys.ts';
import { calledPart, calledRelease, calledThing, fieldsIn, ofWhat } from '../pieces.ts';
import type { Memory } from '../work/record.ts';
import type { DrawnYears, YearsToDraw } from './draw.ts';
import type { Builds, BuiltUp } from './plans.ts';

/*
 * The map with all that is built on a ball as one shape, for all dates at once.
 *
 * It is a map as any other: it has layers, tiles, levels and pages in the directory. But its tiles are pages of years, and
 * each has cuts of its own. The levels go down until a pixel is a quarter of the gaps that the shape closes.
 */

/** How many pixels of the finest level go to one gap, at least. */
const PIXELS_A_GAP = 4;

/** So many bytes a tile may take over the line, all the layers of its map together. */
const MOST_BYTES = limits.content.tile.aboutKB * 1000;

/** What the cook makes of all that is built on a ball. */
export interface BuiltUpMap {
  readonly outside: MapOutside;
  /** The pages of the directory for its tiles. */
  readonly pages: readonly TilePage[];
  /** What was drawn, each with the pieces of the recipes that it rests on. */
  readonly drawn: readonly Made<DrawnYears>[];
}

/** One shape on a ball, with the layer that it is on the map, and the pieces of the recipes that it rests on. */
export interface ShapeOnMap extends Pick<TileEntry, 'layer' | 'plate'> {
  readonly shape: BuiltUp;
  readonly from: readonly string[];
}

/**
 * Every shape on a ball. A layer has the name of its look. Where one look closes gaps of two widths, the width stands in
 * the name as well.
 */
export function shapesOn(block: Block, of: Id, builds: Builds): ShapeOnMap[] {
  const all = builds(block, of).filter(({ value }) => value.sheets.some(({ plans }) => plans.length > 0));
  return all.map(({ value: shape, from }) => {
    const { look, gaps, plate } = shape;
    const isAlone = all.every(({ value }) => value.look !== look || value.gaps === gaps);
    const layer = isAlone ? look : `${look} ${gaps} m`;
    return { layer, ...(plate !== NO_PLATE && { plate }), shape, from };
  });
}

/** From when until when the map of a ball serves. */
export function lastsOn(block: Block, of: Id): Stretch {
  return stretchOf(block.ball(of)?.life ?? block.thing(of).life, block.release.present);
}

/** The pieces of the recipes that settle that, and which pieces of ground the map is made of. */
function mapRestsOn(block: Block, of: Id): string[] {
  const ball = block.ball(of);
  return [
    ofWhat(of, 'built-up ground'),
    ...fieldsIn<Release>(calledRelease(), 'present'),
    ...fieldsIn<Thing>(calledThing(of), 'life'),
    ...(ball ? fieldsIn<Body>(calledPart(ball), 'life') : []),
  ];
}

/** Makes that map, or nothing where no building of a ball shows so. */
export async function builtUpOn(
  block: Block,
  of: Id,
  builds: Builds,
  memory: Memory,
): Promise<BuiltUpMap | undefined> {
  const all = shapesOn(block, of, builds);
  const [first] = all;
  if (!first) return undefined;
  const lasts = lastsOn(block, of);
  const detail = Math.min(...all.map(({ shape }) => shape.gaps));
  const finest = levelFor(first.shape.radius, detail / PIXELS_A_GAP);
  const sheets = await Promise.all(
    all.map(async ({ shape, from, ...sheet }) => {
      const drawn = await memory.work('draw years', {
        of,
        part: BUILT_UP,
        ...sheet,
        ...toDraw(shape, lasts),
        finest,
        room: MOST_BYTES / all.length,
      });
      return { ...sheet, drawn, from };
    }),
  );
  const layers = [...Map.groupBy(all, ({ layer }) => layer)].sort(([a], [b]) => (a < b ? -1 : 1));
  return {
    outside: {
      name: BUILT_UP,
      detail,
      plates: [],
      finest,
      layers: layers.map(([name, alike]): LayerOutside => {
        const [{ shape }] = alike as [ShapeOnMap];
        const carriers = alike.map(({ shape }) => carrierOf(shape));
        return { name, look: shape.look, shown: 'always', change: 'comes and goes', carriers };
      }),
    },
    pages: pagesFor(sheets, finest, lasts),
    drawn: sheets.map(({ drawn, from }) => ({
      value: drawn,
      from: [...new Set([...from, ...mapRestsOn(block, of)])],
    })),
  };
}

/** The plans of a shape, with every date as its place in one list. */
function toDraw(
  { radius, gaps, sheets }: BuiltUp,
  lasts: Stretch,
): Pick<YearsToDraw, 'radius' | 'gaps' | 'dates' | 'sheets'> {
  const all = new Map<string, ExactDate>();
  for (const { plans } of sheets) {
    for (const { from, to } of plans) {
      for (const date of [from, to]) {
        if (compareDates(date, lasts.to) < 0) all.set(`${date.day} ${date.nanoseconds}`, date);
      }
    }
  }
  const dates: Notches = [...all.values()].sort(compareDates);
  const placeOf = (date: ExactDate) => {
    return compareDates(date, lasts.to) < 0 ? notchAt(dates, date) : dates.length;
  };
  return {
    radius,
    gaps,
    dates,
    sheets: sheets.map(({ middle, plans }) => ({
      middle,
      plans: plans.map(({ outline, from, to }) => ({ from: placeOf(from), until: placeOf(to), outline })),
    })),
  };
}

/** Every plan of a shape lies in this circle, and so does all the ground between them. */
function carrierOf({ plate, radius, sheets }: BuiltUp): CarrierOutside {
  const outlines = sheets.map(({ middle, plans }) => {
    const furthest = plans.reduce((most, { outline }) => {
      return outline.reduce((most, [e, n]) => Math.max(most, e * e + n * n), most);
    }, 0);
    const compass = compassAt(middle);
    return EIGHT_CORNERS.map(([east, north]) => {
      const reach = Math.sqrt(furthest) * ROUND_A_CIRCLE;
      return pairOf(wayTo(compass, [east * reach, north * reach], radius));
    });
  });
  const circle = circleRound(outlines);
  return { plate, ...(circle && { circle }) };
}

const SLANT = Math.sqrt(1 / 2);
const EIGHT_CORNERS: readonly Offset[] = [
  [1, 0],
  [SLANT, SLANT],
  [0, 1],
  [-SLANT, SLANT],
  [-1, 0],
  [-SLANT, -SLANT],
  [0, -1],
  [SLANT, -SLANT],
];

/** A figure with eight even sides holds a circle where its corners lie so much further out, and a little more. */
const ROUND_A_CIRCLE = 1.083;

interface Sheet extends Pick<TileEntry, 'layer' | 'plate'> {
  readonly drawn: DrawnYears;
}

/**
 * The pages of the directory. There is one for each face, and one for the quarters of every tile that has a page itself.
 * Each tells every layer of all its tiles, so whoever holds it needs no other to read it.
 */
function pagesFor(sheets: readonly Sheet[], finest: number, { from, to: end }: Stretch): TilePage[] {
  const told = sheets.map(({ drawn }) => new Map(drawn.told.map(({ tile, cuts }) => [wordOf(tile), cuts])));
  const over = new Map<string, Tile>(GLOBE.map((tile) => [wordOf(tile), tile]));
  for (const { tile } of sheets.flatMap(({ drawn }) => drawn.told)) {
    if (tile.level < finest) over.set(wordOf(pageBelow(tile)), pageBelow(tile));
  }
  return [...over.values()].map((over): TilePage => {
    const tiles = tilesUnder(over).filter(({ level }) => level <= finest);
    const entries = sheets.flatMap(({ layer, plate }, at) => {
      return tiles.map((tile): TileEntry => {
        const cuts = told[at]?.get(wordOf(tile)) ?? [];
        const [first] = cuts;
        const isBareFirst = !first || compareDates(from, first.from) < 0;
        return {
          layer,
          ...(plate !== undefined && { plate }),
          tile,
          halved: 0,
          cuts: isBareFirst ? [{ from, nothing: true }, ...cuts] : cuts,
          end,
        };
      });
    });
    return { over, entries };
  });
}
