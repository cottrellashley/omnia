import type { Ground } from '../../contract/ground.ts';
import { type File, type GroundCrowd, roundsADay, type Stood } from '../../contract/ground-crowds.ts';
import type { Offset } from '../../contract/plane.ts';
import type { Life } from '../../contract/time/life.ts';
import { numberOfCrowd, showsAlong, sizeOfSort, sortOfCrowd } from '../../kit/looks/crowds.ts';
import { rowsOfStretch } from '../../kit/templates/crowd/chip.ts';
import { bytesOfStretch, bytesOfTrees, LOWER_THAN, type Stretch } from '../../kit/templates/crowd/packed.ts';
import { joined, type Stands, type Standing as Stay } from '../lives/standing.ts';
import { calledPart, fieldsIn } from '../pieces.ts';
import { STRAY } from './cover.ts';
import { liftedOnDecks } from './decks.ts';
import { heightsRestOn } from './heights.ts';
import { cornersOf, lengthOf } from './lines.ts';
import { groundsOn, type Lying, placeOn, surenessOf } from './lying.ts';
import { leftOut, QUARTERS, quartersThere, quarterThere } from './quarters.ts';
import { type StretchOfLine, stretchesAlong } from './ways.ts';
import { treesIn } from './woods.ts';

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
/** Low plants stand far closer together, and nobody sees them from afar. So their squares are only so many metres wide. */
const LOW_SQUARE = 32;
/** Of a square, first come the trees in its lowest strip. It has so many of them. So one tree is near the next. */
const STRIPS = 8;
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
/** It has room for so many of them in a file, or a quiet street would take as many stays as it has people. */
const FEW = 4;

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
      ...fieldsIn<Ground>(calledPart(ground), 'detail', 'crowds', 'bridges', 'evidence'),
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
    return crowd.groups.flatMap((group) => {
      const [life, there] = [group.life ?? crowd.life ?? lying.life, group.there ?? crowd.there];
      const stays = (some: readonly Some[], { life: own, out }: Lasting): Stay[] => {
        const whole = own === life ? {} : { whole: life };
        return some.map((one) => ({
          ...one,
          life: own,
          ...whole,
          sure,
          own: ownOf(look, out),
        }));
      };
      if ('along' in group) {
        const { laid, chance } = filesOf(lying, crowd, group, look, life);
        return laid.flatMap(({ some, life }) => {
          const lasts = some.length > 0 ? quartersThere(there, life, chance) : [];
          return lasts.flatMap(({ many, life }) => stays(some, { life, out: leftOut(many) }));
        });
      }
      const trees = 'within' in group ? treesIn(crowd.name, group) : group.stand;
      return grovesOf(trees, there !== undefined).flatMap(({ trees, chance, before }) => {
        const lives = quarterThere(quartersThere(there, life, chance), before);
        const grove = lives.length > 0 ? [groveOf(lying, byStrip(trees))] : [];
        return lives.flatMap((life) => stays(grove, { life, out: 0 }));
      });
    });
  });
  CROWDS.set(lying, stays);
  return stays;
}

/** The five bytes of a stay with this look, of which some are not among those that are there. */
function ownOf(look: number, out: number): Uint8Array {
  const key = look * 256 + out;
  const own = OWN.get(key) ?? Uint8Array.of(look, out, 0, 0, 0);
  OWN.set(key, own);
  return own;
}

/** Millions of stays say the same few things of themselves. */
const OWN = new Map<number, Uint8Array>();

type Some = Pick<Stay, 'way' | 'facing' | 'height' | 'size' | 'reach' | 'shape'>;

/** Some of them, for as long as they lie where they do. */
interface Laid {
  readonly some: readonly Some[];
  readonly life: Life;
}

/** For how long some of them are there, and which of every four are not among them, by `leftOut`. */
interface Lasting {
  readonly life: Life;
  readonly out: number;
}

interface Grove {
  readonly trees: readonly Stood[];
  /** A number from 0 up to less than 1 that its square has by chance. */
  readonly chance: number;
  /** How many of the four quarters of the trees there come before this one. */
  readonly before: number;
}

/**
 * Trees, those of about one height in each square of the ground together. Where they come by shares, those of each quarter
 * are a grove of their own. Which quarter a tree belongs to follows from its place.
 */
function grovesOf(trees: readonly Stood[], isByShares: boolean): readonly Grove[] {
  const groves = new Map<string, Grove & { readonly trees: Stood[] }>();
  for (const tree of trees) {
    const [east, north, high] = tree;
    const isLow = high < LOWER_THAN;
    const wide = isLow ? LOW_SQUARE : SQUARE;
    const square = [
      Math.floor(east / wide),
      Math.floor(north / wide),
      isLow ? HIGHER.length + 1 : HIGHER.filter((height) => high >= height).length,
    ];
    const before = isByShares ? Math.floor((QUARTERS * mixed(tree, 1).late) / 256) : 0;
    const key = [...square, before].join();
    const others = groves.get(key);
    if (others) others.trees.push(tree);
    else groves.set(key, { trees: [tree], chance: mixed(square, 1).late / 256, before });
  }
  return [...groves.values()];
}

/** The trees of a square from strip to strip, there along one and back along the next. */
function byStrip(trees: readonly Stood[]): readonly Stood[] {
  const wide = (trees.some(([, , high]) => high >= LOWER_THAN) ? SQUARE : LOW_SQUARE) / STRIPS;
  return trees.toSorted(([oneEast, oneNorth, ...one], [otherEast, otherNorth, ...other]) => {
    const [strip, next] = [Math.floor(oneNorth / wide), Math.floor(otherNorth / wide)];
    if (strip !== next) return strip - next;
    const along = strip % 2 === 0 ? oneEast - otherEast : otherEast - oneEast;
    return along || oneNorth - otherNorth || one[0] - other[0] || one[1] - other[1];
  });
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

/**
 * Things along a line, in stretches that are not too long. Files that chance leaves empty are left out. Whoever goes along
 * a bridge is on its deck, in the years in which that is there. With them comes a number from 0 up to less than 1 that the
 * line has by chance, and that has nothing to do with who is there.
 */
function filesOf(
  onGround: Lying,
  { name }: GroundCrowd,
  file: File,
  look: number,
  whole: Life,
): { readonly laid: readonly Laid[]; readonly chance: number } {
  const sort = sortOfCrowd(look);
  if (!sort) return NOBODY;
  const { along, bends, aside, apart, speed = 0 } = file;
  const line = cornersOf(along, { bends, isClosed: false, most: onGround.ground.detail * STRAY });
  const long = lengthOf(line);
  const { early: chance, late } = chanceOf(name, along, speed);
  // Where a line is shorter than the way from one to the next, only some lines have anybody. Chance says which.
  const files = aside.flatMap((aside, at) => {
    const many = Math.floor(long / apart + ((chance + at * 97) % 256) / 256);
    return many > 0 ? [{ aside, many }] : [];
  });
  if (files.length === 0) return NOBODY;
  const size = sizeOfSort(sort);
  const high = sort.measures === 'its own' ? 0 : sort.measures[2];
  const wide = Math.max(...aside.map(Math.abs)) + size;
  const [first, last] = [line[0] as Offset, line.at(-1) as Offset];
  const isRound = first[0] === last[0] && first[1] === last[1];
  const rounds = speed > 0 ? roundsADay(long, speed) : 0;
  const longest = Math.min(LONGEST, Math.max(SHORTEST, TIMES_LONG * size, FEW * file.apart));
  const laidOn = (lying: Lying, { corners, ...stretch }: StretchOfLine): Some => {
    const middle = middleOf(corners);
    const height = lying.heightAt(middle);
    const told = corners.map((at) => ({ at, up: lying.heightAt(at) - height }));
    const reach = told.reduce((most, { at, up }) => {
      const [far, top] = [lengthOf([middle, at]) + wide, Math.abs(up) + high];
      return Math.max(most, Math.sqrt(far * far + top * top));
    }, 0);
    const { way, facing, seen } = placeOn(lying, middle, size, reach + 1);
    const shape: Stretch = {
      ...stretch,
      long,
      rounds,
      isRound,
      chance,
      files,
      corners: told.map(({ at, up }) => ({ at: seen(at), up })),
    };
    const faces = Math.ceil(rowsOfStretch(shape) / 2);
    return { way, facing, height, size, reach: reach + 1, shape: { bytes: bytesOfStretch(shape), faces } };
  };
  const laid = liftedOnDecks(onGround, line, whole).map(({ lying, life }): Laid => {
    const stretches = stretchesAlong(lying, line, { longest, shows: showsAlong(sort) });
    return { some: stretches.map((stretch) => laidOn(lying, stretch)), life };
  });
  return { laid, chance: late / 256 };
}

const NOBODY = { laid: [], chance: 0 };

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

/** Two numbers from 0 to 255 that something has by chance. Neither follows from the other. */
interface Chances {
  readonly early: number;
  readonly late: number;
}

/**
 * What a line has by chance. It goes by the line itself and by the name of its crowd, so it does not change when another
 * line is taken out of the recipe.
 */
function chanceOf(name: string, along: readonly Offset[], speed: number): Chances {
  const letters = Array.from(name, (letter) => letter.codePointAt(0) as number);
  const [first, last] = [along[0] as Offset, along.at(-1) as Offset];
  return mixed([...letters, ...first, ...last, speed], 1 + along.length);
}

function mixed(numbers: readonly number[], first: number): Chances {
  let mixed = first;
  for (const number of numbers.map((number) => Math.round(number * 10))) {
    mixed = ((((mixed + number) % PRIME) + PRIME) * TIMES) % PRIME;
  }
  return { early: Math.floor(mixed / 2 ** 12) % 256, late: Math.floor(mixed / 2 ** 20) % 256 };
}
