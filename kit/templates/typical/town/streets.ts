import type { Offset } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import { LAID_ON, type TownCover, type TypicalTowns } from '../../../../contract/towns.ts';
import { areaOf } from '../../building/polygon.ts';
import type { Block, Box, PartOfQuarter, Quarter, StreetHere, TownLaid } from './plan.ts';
import { mayReach, roomFor } from './solids.ts';
import { isMetOn, oneOf, reachOn, suitedIn, type Town, whenWithin } from './town.ts';

/*
 * What covers the ground of a town beside its houses: streets, the pavements along them, the yards behind the houses and
 * the square in the middle.
 *
 * All of it is told on the sheet of the town. A street is the line through its middle and a width.
 */

/** A piece of cover in a town. */
export interface LaidInTown {
  /** The name of a cover of the typical ground. */
  readonly cover: string;
  /** Its place in `LAID_ON`. What comes later there lies over what comes before. */
  readonly on: number;
  /** The line through the middle of a street, or else the line round a piece, leftward. */
  readonly line: readonly Offset[];
  readonly width?: number;
  /** When the growing town reached this piece, if after the beginning of the page. */
  readonly from?: number;
}

/** The seed of the choice of covers. */
const COVERS = 31;

/** What each sort of place in a town is covered with on a day, by its place in `LAID_ON`. Nothing lies there without one. */
function coversOn(town: Town, rules: TypicalTowns, day: number): readonly (TownCover | undefined)[] {
  const reach = reachOn(town.of, day);
  const met = suitedIn(rules.covers, town.of).filter((one) => isMetOn(one, day, reach));
  return LAID_ON.map((on, at) => {
    const here = met.filter(({ of }) => of.on === on);
    return oneOf(here, ({ share }) => share, thrown(seedIn(town.of.seed, COVERS), at))?.of;
  });
}

/** What a tile asks of a town. */
export interface AskedOfStreets {
  readonly box: Box;
  /** The day on which the town is told, as exact dates count them. */
  readonly day: number;
  /** The first day of the page. */
  readonly from: number;
  /** What is narrower than this, in metres, is left out. */
  readonly least: number;
  /** Whether a place belongs to this town and has this much usable ground all round it, in metres. */
  readonly isOpen: (place: Offset, room: number) => boolean;
}

/** All that covers the ground of a town in a box, on a day. Of what reaches out of the box, some more is told than lies in it. */
export function* laidInTown(
  rules: TypicalTowns,
  laid: TownLaid,
  { box, day, from, least, isOpen }: AskedOfStreets,
): Generator<LaidInTown> {
  const { town } = laid;
  const reach = reachOn(town.of, day);
  if (reach <= 0) return;
  const covers = coversOn(town, rules, day);
  const [onYards, onSquares, onPavements, onStreets] = ORDER.map((on) => ({ on, of: covers[on] }));
  const first = reachOn(town.of, from);
  // An old street can outlast its houses. A new street waits until the town has grown that far.
  const builtOn = (place: Offset, room: number) => {
    const needs = town.needs(place);
    if (needs > reach || !isOpen(place, room)) return undefined;
    if (needs <= first || town.of.isVillage) return from;
    return whenWithin(town.of, needs).find((days) => days.to > from)?.from;
  };
  for (const quarter of laid.quartersIn(box)) {
    for (const block of quarter.blocks) {
      const laidOn = block.isSquare ? onSquares : onYards;
      if (!laidOn?.of || !mayReach(quarter, block, box)) continue;
      if ((block.across[1] - block.across[0]) * quarter.wide < NARROWEST_OF_BLOCKS * least) continue;
      const middle = quarter.placeOf(...middleOfPart(block));
      const line = roundBlock(quarter, block);
      const since = builtOn(middle, roomFor(middle, line));
      if (since === undefined) continue;
      yield { cover: laidOn.of.cover, on: laidOn.on, line, ...(since > from && { from: since }) };
    }
    for (const street of quarter.streets) {
      if (!onStreets?.of && !onPavements?.of) continue;
      const pavement = onPavements?.of?.wide ?? 0;
      const enough = street.isMain ? least / MAIN_SHOWS : least;
      const wide = street.width + 2 * pavement;
      if (wide < enough) continue;
      const laidOn = (a: Offset, b: Offset) => {
        if (!liesOver(a, b, wide / 2, box)) return undefined;
        // Include the round caps and the pavement. Dry ends alone can straddle a channel.
        const room = (wide + Math.hypot(b[0] - a[0], b[1] - a[1])) / 2;
        return builtOn([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], room);
      };
      for (const { line, since } of stretchesOf(quarter, street, least, laidOn)) {
        const piece = { line, ...(since > from && { from: since }) };
        if (onPavements?.of) yield { cover: onPavements.of.cover, on: onPavements.on, ...piece, width: wide };
        if (onStreets?.of && street.width >= enough) {
          yield { cover: onStreets.of.cover, on: onStreets.on, ...piece, width: street.width };
        }
      }
    }
  }
}

/** The four sorts of place, in the order that this page takes them. */
const ORDER = (['yards', 'squares', 'pavements', 'streets'] as const).map((on) => LAID_ON.indexOf(on));

/** Main streets are few, and show how a town lies. So they are told where they are so many times narrower than all else. */
const MAIN_SHOWS = 10;

/** A block is told where it is so many times as deep as the narrowest thing that is. */
const NARROWEST_OF_BLOCKS = 3;

function middleOfPart({ along, across }: PartOfQuarter): Offset {
  return [(along[0] + along[1]) / 2, (across[0] + across[1]) / 2];
}

/** A line that winds has a corner every so many metres, or every so many times what is just wide enough to be told. */
const [EVERY, TIMES_LEAST] = [13, 3] as const;

function roundBlock({ placeOf, plan, long, wide }: Quarter, { along, across }: Block): Offset[] {
  const corners = [
    [along[0], across[0]],
    [along[1], across[0]],
    [along[1], across[1]],
    [along[0], across[1]],
  ] as const;
  const line = corners.flatMap(([x, y], at): Offset[] => {
    const [toX, toY] = corners[(at + 1) % corners.length] as Offset;
    const metres = Math.abs(toX - x) * long + Math.abs(toY - y) * wide;
    const steps = plan.winds === 0 ? 1 : Math.max(1, Math.round(metres / (2 * EVERY)));
    return Array.from({ length: steps }, (_, step) => {
      return placeOf(x + (step / steps) * (toX - x), y + (step / steps) * (toY - y));
    });
  });
  return areaOf(line) > 0 ? line : line.toReversed();
}

/** Join successive stretches that were laid together. */
function* stretchesOf(
  { placeOf, plan, long, wide }: Quarter,
  { along, across }: StreetHere,
  least: number,
  laidOn: (from: Offset, to: Offset) => number | undefined,
): Generator<{ line: Offset[]; since: number }> {
  const metres = (along[1] - along[0]) * long + (across[1] - across[0]) * wide;
  // Test even a long straight street at short intervals so it can reach close to a shore.
  const each = Math.min(3 * EVERY, Math.max(EVERY, TIMES_LEAST * least) * (plan.winds === 0 ? 3 : 1));
  const steps = Math.max(1, Math.round(metres / each));
  const placeAt = (step: number) => {
    const share = step / steps;
    return placeOf(along[0] + share * (along[1] - along[0]), across[0] + share * (across[1] - across[0]));
  };
  let line: Offset[] = [];
  let since: number | undefined;
  let before = placeAt(0);
  for (let step = 1; step <= steps; step += 1) {
    const place = placeAt(step);
    const starts = laidOn(before, place);
    if (since !== starts) {
      if (since !== undefined) yield { line, since };
      since = starts;
      line = [before];
    }
    if (since !== undefined) line.push(place);
    before = place;
  }
  if (since !== undefined) yield { line, since };
}

/**
 * Whether the stretch of a street from one corner to the next lies over some of a box. The corners lie further from each
 * other than a small tile is wide. So a street may cross a tile, or cover all of it, without any corner in it.
 */
function liesOver(
  [fromX, fromY]: Offset,
  [toX, toY]: Offset,
  half: number,
  { left, right, low, high }: Box,
): boolean {
  if (Math.max(fromX, toX) < left - half || Math.min(fromX, toX) > right + half) return false;
  if (Math.max(fromY, toY) < low - half || Math.min(fromY, toY) > high + half) return false;
  // A street that runs past the box at an angle has all of it on one side.
  const [x, y] = [toX - fromX, toY - fromY];
  const far = half * Math.sqrt(x * x + y * y);
  const aside = [low, high].flatMap((up) => [left, right].map((to) => x * (up - fromY) - y * (to - fromX)));
  return Math.min(...aside) <= far && Math.max(...aside) >= 0 - far;
}
