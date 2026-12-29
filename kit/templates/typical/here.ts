import { type ClimateHeld, climateHeldAt } from '../../../contract/climate-page.ts';
import type { ClimateHere } from '../../../contract/climates.ts';
import type { KnownOnPage } from '../../../contract/known-ground.ts';
import {
  type DaysOfTowns,
  type HereMade,
  type HereToMake,
  PARTS_ACROSS,
  type Sheet,
  type TownsMade,
} from '../../../contract/made.ts';
import { pairOf } from '../../../contract/plane.ts';
import { settledRound } from '../../../contract/settled.ts';
import { directionIn, pixelAt, TILE_PIXELS, type Tile } from '../../../contract/tiles.ts';
import type { ExactDate } from '../../../contract/time/dates.ts';
import { dateOfYear } from '../../../contract/time/years.ts';
import { SURFACES, type Surface, type TypicalGround } from '../../../contract/typical.ts';
import { type Facts, kindsAt, standingOn } from '../../typical.ts';
import { inFewWords } from './pictured.ts';
import { type PagesOfMaps, placeIn, STRAYS, surfacesIn } from './surfaces.ts';
import { townsInParts } from './town/near.ts';

/*
 * What is there on a piece of a globe at a date: which surface the maps show in each part of it, and which kinds of ground
 * the climate brings to each surface. `contract/made.ts` says what this is for.
 */

/** What is there, as the name of a page of the ground carries it. */
export interface Here {
  readonly surfaces: readonly SurfaceHere[];
  /** What tells the surfaces apart, where there is more than one. */
  readonly sheets?: readonly Sheet[];
}

/** One surface, with the kinds of ground that it has there and with what stands on them. */
export interface SurfaceHere {
  readonly is: Surface;
  readonly kinds: readonly AtCorners[];
  readonly things: readonly AtCorners[];
}

/**
 * How much of a place something has, in parts of 255, in the corners of a piece at the level `CELL`: in the two at the
 * bottom from the left to the right, and then in the two at the top. The first number is its place in the rules.
 */
export type AtCorners = readonly [which: number, number, number, number, number];

/** A climate for a globe of which nobody knows any. Whatever asks for nothing suits it. */
const NO_CLIMATE: ClimateHere = { coldest: 0, warmest: 0, rain: 0 };

/** A part lies all in one surface where no line comes so near to it, in metres: what is there reaches a little over it. */
const NEAR = 500 + 2 * STRAYS;

/** What it goes by. The radius is that of the globe, in metres. */
export interface ToSayWhatIsHere {
  readonly rules: TypicalGround;
  readonly radius: number;
  /** The day on which the year 0 begins. */
  readonly yearZero: number;
  readonly climate?: ClimateHeld | undefined;
  readonly known?: KnownOnPage | undefined;
  readonly pages: PagesOfMaps;
}

export function hereMade(
  { tile, when, towns, sheets }: Pick<HereToMake, 'tile' | 'when' | 'towns' | 'sheets'>,
  by: ToSayWhatIsHere,
): HereMade {
  const { rules, radius, climate, pages } = by;
  const settled = towns && townsMade(tile, towns, by);
  const found = surfacesOn(tile, sheets, rules, radius, pages);
  // Places are told on the ground as its plates carry it, just as this piece is. The climate goes by them, and so does what
  // there is only in some parts of the globe.
  const corners = CORNERS.map(([x, y]): Corner => {
    const place = pairOf(directionIn(tile, x, y));
    return { place, climate: climate ? climateHeldAt(climate, when, place) : NO_CLIMATE };
  });
  const told = new Map(
    [...found.all].map((is) => [is, surfaceHere(SURFACES[is] as Surface, rules, corners, when)]),
  );
  const surfaces = [...told.values()];
  const alone = [...told.entries()];
  const toTell = sheets.map((sheet) => ('picture' in sheet ? inFewWords(sheet, tile, pages) : sheet));
  return {
    parts: Uint8Array.from(found.parts, (is) =>
      is < 0 ? 0 : alone.findIndex(([other]) => other === is) + 1,
    ),
    texts: [
      JSON.stringify({ surfaces, ...(surfaces.length > 1 && { sheets: toTell }) } satisfies Here),
      ...surfaces.map((one) => JSON.stringify({ surfaces: [one] } satisfies Here)),
    ],
    ...(settled && { towns: settled }),
  };
}

function townsMade(
  tile: Tile,
  days: DaysOfTowns,
  { rules, radius, yearZero, climate, known }: ToSayWhatIsHere,
): TownsMade | undefined {
  if (!rules.towns || !known?.towns) return undefined;
  return townsInParts(tile, days, {
    settled: settledRound(known.towns, radius, tile),
    radius,
    climate,
    dayOf: (year) => dateOfYear(year, yearZero).day,
  });
}

const CORNERS = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
] as const;

/** What is known of a corner of a piece. */
type Corner = Required<Pick<Facts, 'climate' | 'place'>>;

function surfaceHere(
  is: Surface,
  rules: TypicalGround,
  corners: readonly Corner[],
  date: ExactDate,
): SurfaceHere {
  const kinds = atCorners(rules.kinds, corners, (corner) => kindsAt(rules, { ...corner, surface: is, date }));
  const sorts = new Set(kinds.flatMap(([which]) => rules.kinds[which]?.stands.map(({ sort }) => sort) ?? []));
  const things = [...sorts].flatMap((sort) => {
    return atCorners(rules.things, corners, (corner) => standingOn(rules, { sort }, { ...corner, date }));
  });
  return { is, kinds, things };
}

/** How much each of a list has in every corner. What has nothing in any of them is left out. */
function atCorners<Of>(
  all: readonly Of[],
  corners: readonly Corner[],
  shared: (corner: Corner) => readonly { readonly of: Of; readonly share: number }[],
): readonly AtCorners[] {
  const each = corners.map(shared);
  return all.flatMap((of, which): AtCorners[] => {
    const shares = each.map((there) => Math.round(255 * (there.find((one) => one.of === of)?.share ?? 0)));
    return shares.some((share) => share > 0) ? [[which, ...shares] as unknown as AtCorners] : [];
  });
}

/** Which surface each part has, or -1 where a line runs through it or near it, and all that there are. */
function surfacesOn(
  tile: Tile,
  sheets: readonly Sheet[],
  rules: TypicalGround,
  radius: number,
  pages: PagesOfMaps,
): { readonly parts: readonly number[]; readonly all: ReadonlySet<number> } {
  const across = 2 * PARTS_ACROSS + 1;
  const apart = (pixelAt(radius, tile.level) * TILE_PIXELS) / (across - 1);
  const insideOf = surfacesIn(sheets, rules, { radius, pages, apart });
  const inside = new Float64Array(SURFACES.length);
  // No place of a part is further than this from the nearest one that is asked about.
  const between = apart / Math.SQRT2;
  const all = new Set<number>();
  const places = Array.from({ length: across * across }, (_, at) => {
    const [x, y] = [(at % across) / (across - 1), Math.floor(at / across) / (across - 1)];
    insideOf(placeIn(tile, x, y), inside);
    let is = 0;
    for (let other = 1; other < inside.length; other += 1) {
      if ((inside[other] as number) > (inside[is] as number)) is = other;
    }
    all.add(is);
    return (inside[is] as number) > NEAR + between ? is : -1 - is;
  });
  const parts = Array.from({ length: PARTS_ACROSS * PARTS_ACROSS }, (_, part) => {
    const [x, y] = [2 * (part % PARTS_ACROSS), 2 * Math.floor(part / PARTS_ACROSS)];
    const first = places[y * across + x] as number;
    for (let up = 0; up < 3; up += 1) {
      for (let right = 0; right < 3; right += 1) {
        if (places[(y + up) * across + x + right] !== first) return -1;
      }
    }
    return Math.max(-1, first);
  });
  return { parts, all };
}
