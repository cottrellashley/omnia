import type { Ground } from '../../contract/ground.ts';
import { type File, type GroundCrowd, roundsADay, type Stood } from '../../contract/ground-crowds.ts';
import type { Offset } from '../../contract/plane.ts';
import { numberOfCrowd, sizeOfSort, sortOfCrowd } from '../../kit/looks/crowds.ts';
import { rowsOfStretch } from '../../kit/templates/crowd/chip.ts';
import { bytesOfStretch, bytesOfTrees, type Stretch } from '../../kit/templates/crowd/packed.ts';
import { joined, type Stands, type Standing as Stay } from '../lives/standing.ts';
import { calledPart, fieldsIn } from '../pieces.ts';
import { STRAY } from './cover.ts';
import { heightsRestOn } from './heights.ts';
import { cornersOf, lengthOf } from './lines.ts';
import { groundsOn, type Lying, placeOn, surenessOf } from './lying.ts';
import { stretchesOf } from './patches.ts';

/*
 * What is on a piece of ground by the many, as something that is there for some years: its trees, its cars, its boats and
 * its people.
 *
 * None of them is a stay of its own, or a page would hold few of them. Trees that stand close together are one, and so is
 * a stretch of a line with all who stand or go along it. The visitor's machine works out each of them from there.
 */

/** Trees of about one height that stand in one square of the ground, so many metres wide, are one stay. */
const SQUARE = 128;
/** Those higher than this in metres are apart from the lower ones. So a picture from afar need not load the low ones. */
const HIGHER = [8, 16] as const;
/** Of a square, first come the trees in its lowest strip, which is so many metres wide. So one is near the next. */
const STRIP = 16;
/**
 * A tree counts for so many times its size. It is a dark dab on light ground, so it is seen from further off than a wall
 * that is as high.
 */
const COUNTS = 1.6;

/**
 * A stretch is about so many times as long as one of those that go there, and so many metres long at least and at most. So
 * it does not call for a page in pictures in which they are too small to be seen.
 */
const [TIMES_LONG, SHORTEST, LONGEST] = [20, 60, 400];
/** So many corners a stretch has at most, because the chip looks for the right one each time. */
const MOST_CORNERS = 24;
/** A line has a corner wherever the ground lies further from it than this, in metres. */
const OFF_THE_GROUND = 0.06;
/** But no two of them lie nearer to each other than this. */
const CLOSEST = 4;

/**
 * The crowds of all pieces of ground on a ball, by the plates that carry them. A ground without any says so too, because
 * its pages rest on that.
 */
export const crowdsOn: Stands = (block, of) => {
  const grounds = groundsOn(block, of);
  return [...Map.groupBy(grounds, ({ plate }) => plate)].map(([plate, all]) => ({
    value: {
      of,
      radius: (all[0] as Lying).radius,
      plate,
      standing: all.flatMap(crowdsOf),
      join: joined,
    },
    from: all.flatMap(({ ground }) => [
      ...heightsRestOn(block, ground),
      ...fieldsIn<Ground>(calledPart(ground), 'detail', 'crowds', 'evidence'),
    ]),
  }));
};

/** The crowds of each ground. A city has a hundred thousand trees, and the cook and its proof ask again and again. */
const CROWDS = new WeakMap<Lying, readonly Stay[]>();

function crowdsOf(lying: Lying): readonly Stay[] {
  const known = CROWDS.get(lying);
  if (known) return known;
  const sure = surenessOf(lying.ground.evidence, 'crowds');
  const stays = lying.ground.crowds.flatMap((crowd) => {
    const look = numberOfCrowd(crowd.look);
    // The kit has no such thing, so there is nothing to draw.
    if (look === undefined) return [];
    const own = Uint8Array.of(look, 0, 0, 0, 0);
    return crowd.groups.flatMap((group) => {
      const life = group.life ?? crowd.life ?? lying.life;
      const some = 'stand' in group ? grovesOf(lying, group.stand) : filesOf(lying, crowd, group, look);
      return some.map((one): Stay => ({ ...one, life, sure, own }));
    });
  });
  CROWDS.set(lying, stays);
  return stays;
}

type Some = Pick<Stay, 'way' | 'facing' | 'height' | 'size' | 'reach' | 'shape'>;

/** Trees, those of about one height in each square of the ground together. */
function grovesOf(lying: Lying, trees: readonly Stood[]): Some[] {
  const squares = new Map<string, Stood[]>();
  for (const tree of trees) {
    const [east, north, high] = tree;
    const square = [
      Math.floor(east / SQUARE),
      Math.floor(north / SQUARE),
      HIGHER.filter((height) => high >= height).length,
    ].join();
    const others = squares.get(square);
    if (others) others.push(tree);
    else squares.set(square, [tree]);
  }
  return [...squares.values()].map((trees) => groveOf(lying, trees.toSorted(byStrip)));
}

/** From strip to strip, there along one and back along the next. */
function byStrip([oneEast, oneNorth, ...one]: Stood, [otherEast, otherNorth, ...other]: Stood): number {
  const [strip, next] = [Math.floor(oneNorth / STRIP), Math.floor(otherNorth / STRIP)];
  if (strip !== next) return strip - next;
  const along = strip % 2 === 0 ? oneEast - otherEast : otherEast - oneEast;
  return along || oneNorth - otherNorth || one[0] - other[0] || one[1] - other[1];
}

function groveOf(lying: Lying, trees: readonly Stood[]): Some {
  const middle = middleOf(trees.map(([east, north]) => [east, north]));
  const height = lying.heightAt(middle);
  let [size, reach] = [0, 0];
  const told = trees.map(([east, north, high, wide]) => {
    const at: Offset = [east, north];
    const up = lying.heightAt(at) - height;
    const [far, top] = [lengthOf([middle, at]) + wide / 2, Math.abs(up) + high];
    size = Math.max(size, COUNTS * high, COUNTS * wide);
    reach = Math.max(reach, Math.sqrt(far * far + top * top));
    return { at, up, high, wide };
  });
  const { way, facing, seen } = placeOn(lying, middle, size, reach + 1);
  const bytes = bytesOfTrees(told.map((tree) => ({ ...tree, at: seen(tree.at) })));
  // Two rows of the chip take the room of one face.
  return { way, facing, height, size, reach: reach + 1, shape: { bytes, faces: Math.ceil(told.length / 2) } };
}

/** Things along a line, in stretches that are not too long. Files that chance leaves empty are left out. */
function filesOf(lying: Lying, { name }: GroundCrowd, file: File, look: number): Some[] {
  const sort = sortOfCrowd(look);
  if (!sort) return [];
  const { along, bends, aside, apart, speed = 0 } = file;
  const line = cornersOf(along, { bends, isClosed: false, most: lying.ground.detail * STRAY });
  const long = lengthOf(line);
  const chance = chanceOf(name, along, speed);
  // Where a line is shorter than the way from one to the next, only some lines have anybody. Chance says which.
  const files = aside.flatMap((aside, at) => {
    const many = Math.floor(long / apart + ((chance + at * 97) % 256) / 256);
    return many > 0 ? [{ aside, many }] : [];
  });
  if (files.length === 0) return [];
  const size = sizeOfSort(sort);
  const high = sort.measures === 'its own' ? 0 : sort.measures[2];
  const wide = Math.max(...aside.map(Math.abs)) + size;
  const [first, last] = [line[0] as Offset, line.at(-1) as Offset];
  const isRound = first[0] === last[0] && first[1] === last[1];
  const rounds = speed > 0 ? roundsADay(long, speed) : 0;
  const longest = Math.min(LONGEST, Math.max(SHORTEST, TIMES_LONG * size));
  let begins = 0;
  return stretchesOf(line, longest)
    .flatMap((stretch) => withFewCorners(onTheGround(lying, stretch)))
    .map((corners): Some => {
      const middle = middleOf(corners);
      const height = lying.heightAt(middle);
      const told = corners.map((at) => ({ at, up: lying.heightAt(at) - height }));
      const reach = told.reduce((most, { at, up }) => {
        const [far, top] = [lengthOf([middle, at]) + wide, Math.abs(up) + high];
        return Math.max(most, Math.sqrt(far * far + top * top));
      }, 0);
      const { way, facing, seen } = placeOn(lying, middle, size, reach + 1);
      const own = lengthOf(corners);
      const shape: Stretch = {
        long,
        begins,
        rounds,
        isRound,
        chance,
        files,
        corners: told.map(({ at, up }) => ({ at: seen(at), up })),
      };
      begins += own;
      const faces = Math.ceil(rowsOfStretch(shape) / 2);
      return { way, facing, height, size, reach: reach + 1, shape: { bytes: bytesOfStretch(shape), faces } };
    });
}

/** The same line with more corners, where the ground between two of them lies over it or under it. */
function onTheGround(lying: Lying, line: readonly Offset[]): Offset[] {
  const [first, ...others] = line as readonly [Offset, ...Offset[]];
  const corners = [first];
  const goTo = (to: Offset): void => {
    const from = corners.at(-1) as Offset;
    const [low, high] = [lying.heightAt(from), lying.heightAt(to)];
    const between = (share: number): Offset => [
      from[0] + share * (to[0] - from[0]),
      from[1] + share * (to[1] - from[1]),
    ];
    const isOff = [1 / 4, 1 / 2, 3 / 4].some((share) => {
      const straight = low + share * (high - low);
      return Math.abs(lying.heightAt(between(share)) - straight) > OFF_THE_GROUND;
    });
    if (!isOff || lengthOf([from, to]) < 2 * CLOSEST) corners.push(to);
    else for (const next of [between(1 / 2), to]) goTo(next);
  };
  for (const corner of others) goTo(corner);
  return corners;
}

/** Cuts a stretch with many corners into several with fewer. */
function withFewCorners(line: readonly Offset[]): (readonly Offset[])[] {
  const cut: (readonly Offset[])[] = [];
  for (let from = 0; from < line.length - 1; from += MOST_CORNERS - 1) {
    cut.push(line.slice(from, from + MOST_CORNERS));
  }
  return cut;
}

/** The middle of the box round some places. */
function middleOf(places: readonly Offset[]): Offset {
  const along = (axis: 0 | 1): number => {
    const [least, most] = places.reduce<readonly [number, number]>(
      ([least, most], place) => [Math.min(least, place[axis]), Math.max(most, place[axis])],
      [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
    );
    return (least + most) / 2;
  };
  return [along(0), along(1)];
}

/** Any whole number under this one times the other is still told to the last digit. */
const [PRIME, TIMES] = [2_147_483_647, 48_271];

/**
 * A number from 0 to 255 that a line has by chance. It goes by the line itself and by the name of its crowd, so it does not
 * change when another line is taken out of the recipe.
 */
function chanceOf(name: string, along: readonly Offset[], speed: number): number {
  const letters = Array.from(name, (letter) => letter.codePointAt(0) as number);
  const [first, last] = [along[0] as Offset, along.at(-1) as Offset];
  let mixed = 1 + along.length;
  for (const number of [...letters, ...first, ...last, speed].map((number) => Math.round(number * 10))) {
    mixed = ((((mixed + number) % PRIME) + PRIME) * TIMES) % PRIME;
  }
  return Math.floor(mixed / 4096) % 256;
}
