import type { Offset } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import { LAID_ON, type TownCover, type TypicalTowns } from '../../../../contract/towns.ts';
import { areaOf } from '../../building/polygon.ts';
import type { Block, Box, PartOfQuarter, Quarter, StreetHere, TownLaid } from './plan.ts';
import { mayReach } from './solids.ts';
import { isMetOn, oneOf, reachOn, suitedIn, type Town } from './town.ts';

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
}

/** The seed of the choice of covers. */
const COVERS = 31;

/** What each sort of place in a town is covered with on a day, by its place in `LAID_ON`. Nothing lies there without one. */
function coversOn(town: Town, rules: TypicalTowns, day: number): readonly (TownCover | undefined)[] {
  const reach = reachOn(town.of, day);
  const met = suitedIn(rules.covers, town.of).filter((one) => isMetOn(one, day, reach));
  return LAID_ON.map((on, at) => {
    const here = met.filter(({ of }) => of.on === on);
    return oneOf(here, ({ share }) => share, thrown(seedIn(town.of.chance, COVERS), at))?.of;
  });
}

/** What a tile asks of a town. */
export interface AskedOfStreets {
  readonly box: Box;
  /** The day on which the town is told, as exact dates count them. */
  readonly day: number;
  /** What is narrower than this, in metres, is left out. */
  readonly least: number;
  /** Whether a place on the sheet of the town can be built on, and is its own. */
  readonly isOpen: (place: Offset) => boolean;
}

/** All that covers the ground of a town in a box, on a day. Of what reaches out of the box, some more is told than lies in it. */
export function* laidInTown(
  rules: TypicalTowns,
  laid: TownLaid,
  { box, day, least, isOpen }: AskedOfStreets,
): Generator<LaidInTown> {
  const { town } = laid;
  const reach = reachOn(town.of, day);
  if (reach <= 0) return;
  const covers = coversOn(town, rules, day);
  const [onYards, onSquares, onPavements, onStreets] = ORDER.map((on) => ({ on, of: covers[on] }));
  const isBuilt = (place: Offset) => town.needs(place) <= reach && isOpen(place);
  const isHere = (place: Offset) => isInBox(place, box) && isBuilt(place);
  for (const quarter of laid.quartersIn(box)) {
    for (const block of quarter.blocks) {
      const laidOn = block.isSquare ? onSquares : onYards;
      if (!laidOn?.of || !mayReach(quarter, block, box)) continue;
      if ((block.across[1] - block.across[0]) * quarter.wide < NARROWEST_OF_BLOCKS * least) continue;
      if (!isBuilt(quarter.placeOf(...middleOfPart(block)))) continue;
      yield { cover: laidOn.of.cover, on: laidOn.on, line: roundBlock(quarter, block) };
    }
    for (const street of quarter.streets) {
      if (!onStreets?.of && !onPavements?.of) continue;
      const pavement = onPavements?.of?.wide ?? 0;
      const enough = street.isMain ? least / MAIN_SHOWS : least;
      if (street.width + 2 * pavement < enough) continue;
      for (const line of stretchesOf(quarter, street, least, isHere)) {
        if (onPavements?.of) {
          yield { cover: onPavements.of.cover, on: onPavements.on, line, width: street.width + 2 * pavement };
        }
        if (onStreets?.of && street.width >= enough) {
          yield { cover: onStreets.of.cover, on: onStreets.on, line, width: street.width };
        }
      }
    }
  }
}

/** The four sorts of place, in the order that this page takes them. */
const ORDER = (['yards', 'squares', 'pavements', 'streets'] as const).map((on) => LAID_ON.indexOf(on));

/** Main streets are few, and show how a town lies. So they are told where they are so many times narrower than all else. */
const MAIN_SHOWS = 3;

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

/** The pieces of a street that lie where something is told, each with the corner before and the one after. */
function* stretchesOf(
  { placeOf, plan, long, wide }: Quarter,
  { along, across }: StreetHere,
  least: number,
  isHere: (place: Offset) => boolean,
): Generator<Offset[]> {
  const metres = (along[1] - along[0]) * long + (across[1] - across[0]) * wide;
  // A straight street has corners too, because it ends where the town does.
  const each = Math.max(EVERY, TIMES_LEAST * least) * (plan.winds === 0 ? 3 : 1);
  const steps = Math.max(1, Math.round(metres / each));
  const placeAt = (step: number) => {
    const share = step / steps;
    return placeOf(along[0] + share * (along[1] - along[0]), across[0] + share * (across[1] - across[0]));
  };
  let line: Offset[] = [];
  let [before, wasHere] = [placeAt(0), false];
  for (let step = 0; step <= steps; step += 1) {
    const place = step === 0 ? before : placeAt(step);
    const here = isHere(place);
    if (here) {
      if (!wasHere && step > 0) line.push(before);
      line.push(place);
    } else if (wasHere) {
      line.push(place);
      if (line.length > 1) yield line;
      line = [];
    }
    [before, wasHere] = [place, here];
  }
  if (line.length > 1) yield line;
}

function isInBox([x, y]: Offset, { left, right, low, high }: Box): boolean {
  return x >= left && x <= right && y >= low && y <= high;
}
