import { type ClimateHeld, climateHeldAt } from '../../../contract/climate-page.ts';
import type { ClimateHere } from '../../../contract/climates.ts';
import {
  type KnownHere,
  type KnownOnPage,
  knownAt,
  type ShareOfKind,
} from '../../../contract/known-ground.ts';
import {
  CORNERS_ACROSS,
  type DaysOfTowns,
  type HereMade,
  type HereToMake,
  type LandMade,
  PARTS_ACROSS,
  type Sheet,
  type TownsMade,
  type WinterMade,
} from '../../../contract/made.ts';
import { pairOf } from '../../../contract/plane.ts';
import { settledRound } from '../../../contract/settled.ts';
import { directionIn, pixelAt, TILE_PIXELS, type Tile } from '../../../contract/tiles.ts';
import { dateOfYear } from '../../../contract/time/years.ts';
import { SURFACES, type Surface, type TypicalGround } from '../../../contract/typical.ts';
import { type Facts, kindsAt, standingOn } from '../../typical.ts';
import { landMadeOn } from './land/here.ts';
import { villagesInParts } from './land/villages.ts';
import { inFewWords, snowOver } from './pictured.ts';
import { type PagesOfMaps, placeIn, STRAYS, surfacesIn } from './surfaces.ts';
import { townsInParts } from './town/near.ts';

/*
 * What is there on a piece of a globe at a date: which surface the maps show in each part of it, which kinds of ground lie
 * on each surface, and how much of the land people work. Where somebody knows what lay there, that says the kinds, and else
 * the climate brings them. `contract/made.ts` says what this is for.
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
  const { rules, radius, yearZero, climate, known, pages } = by;
  const settled = towns && townsMade(tile, towns, by);
  const found = surfacesOn(tile, sheets, rules, radius, pages);
  // Places are told on the ground as its plates carry it, just as this piece is. The climate goes by them, and so do the
  // known ground and what there is only in some parts of the globe.
  const corners = CORNERS.map(([x, y]): Corner => {
    const place = pairOf(directionIn(tile, x, y));
    const there = known && knownAt(known, when, place);
    return {
      climate: there?.climate ?? (climate ? climateHeldAt(climate, when, place) : NO_CLIMATE),
      date: when,
      place,
      ...(known && there && { known: kindsUnderRules(rules, known, there) }),
    };
  });
  const told = new Map(
    [...found.all].map((is) => [is, surfaceHere(SURFACES[is] as Surface, rules, corners)]),
  );
  const surfaces = [...told.values()];
  const alone = [...told.entries()];
  const land = found.all.has(DRY) && known && landMadeOn(tile, when, { rules, known, climate, yearZero });
  const toTell = sheets.map((sheet) => {
    return 'picture' in sheet ? inFewWords(sheet, tile, pages) : sheet;
  });
  const between = Array.from({ length: CORNERS_ACROSS * CORNERS_ACROSS }, (_, at) => {
    const [column, row] = [at % CORNERS_ACROSS, Math.floor(at / CORNERS_ACROSS)];
    return placeIn(tile, column / PARTS_ACROSS, row / PARTS_ACROSS);
  });
  const numbers = snowOver(sheets, between, radius, pages);
  return {
    parts: Uint8Array.from(found.parts, (is) =>
      is < 0 ? 0 : alone.findIndex(([other]) => other === is) + 1,
    ),
    texts: [
      JSON.stringify({ surfaces, ...(surfaces.length > 1 && { sheets: toTell }) } satisfies Here),
      ...surfaces.map((one) => JSON.stringify({ surfaces: [one] } satisfies Here)),
    ],
    ...(land && { land: { ...land, on: [0, alone.findIndex(([is]) => is === DRY) + 1] } satisfies LandMade }),
    ...(settled && { towns: settled }),
    ...(numbers && { winter: { numbers, ...coversOfWinter(rules) } }),
  };
}

/** What the rules have for whatever never melts, and which of their covers are water. */
function coversOfWinter({ kinds, covers }: TypicalGround): Omit<WinterMade, 'numbers'> {
  const lowestOn = (surface: Surface) => {
    const names = kinds.flatMap((kind) => (kind.on.includes(surface) ? (kind.covers[0]?.cover ?? []) : []));
    return [...new Set(names)].map((cover) => covers.findIndex(({ name }) => name === cover));
  };
  const [[snow], [ice]] = [lowestOn('ice on land'), lowestOn('ice on the sea')];
  return { ...(snow !== undefined && { snow }), ...(ice !== undefined && { ice }), water: lowestOn('sea') };
}

/** What is known of a corner of the piece. */
type Corner = Omit<Facts, 'surface'>;

/** Only on dry land does anybody work the ground. */
const DRY = SURFACES.indexOf('land');

/**
 * The kinds that are known to lie at a place, as far as nothing else lays them out. Where the rules say which spot is a
 * field and which one lies in a town, there the ground is told as it would be without them.
 */
function kindsUnderRules(
  { land, towns }: TypicalGround,
  { used }: KnownOnPage,
  { kinds, unused }: KnownHere,
): readonly ShareOfKind[] {
  const byRules = [land?.farmed, land?.grazed, towns?.ground];
  const uses = kinds.filter(({ kind }) => used.kinds.includes(kind));
  const others = uses.filter(({ kind }) => !byRules.includes(kind));
  if (others.length === uses.length) return kinds;
  const back = 1 - sumOf(others) / sumOf(uses);
  const natural = unused.map(({ kind, share }) => {
    const left = kinds.find((one) => one.kind === kind)?.share ?? 0;
    return { kind, share: left + back * (share - left) };
  });
  return [...natural, ...others];
}

function sumOf(kinds: readonly ShareOfKind[]): number {
  return kinds.reduce((sum, { share }) => sum + share, 0);
}

function townsMade(
  tile: Tile,
  days: DaysOfTowns,
  { rules, radius, yearZero, climate, known }: ToSayWhatIsHere,
): TownsMade | undefined {
  if (!rules.towns || !known) return undefined;
  return townsInParts(tile, days, {
    settled: known.towns ? settledRound(known.towns, radius, tile) : [],
    villages: villagesInParts(tile, { rules, radius, known, climate, yearZero }),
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

function surfaceHere(surface: Surface, rules: TypicalGround, corners: readonly Corner[]): SurfaceHere {
  const kinds = atCorners(rules.kinds, corners, (corner) => kindsAt(rules, { ...corner, surface }));
  const sorts = new Set(kinds.flatMap(([which]) => rules.kinds[which]?.stands.map(({ sort }) => sort) ?? []));
  const things = [...sorts].flatMap((sort) => {
    return atCorners(rules.things, corners, (corner) => standingOn(rules, { sort }, corner));
  });
  return { is: surface, kinds, things };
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
  // A narrow river can fit between all the probes of a piece. Keep the
  // water and its sheet available where a bank can pass between them.
  const water = SURFACES.indexOf('sea');
  const mayHaveChannels = sheets.some((sheet) => 'picture' in sheet);
  const places = Array.from({ length: across * across }, (_, at) => {
    const [x, y] = [(at % across) / (across - 1), Math.floor(at / across) / (across - 1)];
    insideOf(placeIn(tile, x, y), inside);
    let is = 0;
    for (let other = 1; other < inside.length; other += 1) {
      if ((inside[other] as number) > (inside[is] as number)) is = other;
    }
    all.add(is);
    if (mayHaveChannels && is === DRY && (inside[water] as number) >= -between) all.add(water);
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
