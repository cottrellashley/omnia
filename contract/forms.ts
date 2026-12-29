import { metres, type Point, three } from './places.ts';
import {
  andThen,
  eachNamed,
  list,
  name,
  number,
  oneForm,
  optional,
  type Reader,
  record,
  refuse,
  words,
} from './reading.ts';

/*
 * What a specimen is built from.
 *
 * A piece of a specimen is made of forms: balls, eggs, rods, solids with flat sides, threads and clouds of dots. Each
 * place in a form is counted in metres from the middle of its piece, along the axes of the specimen, and so is each
 * radius. How many copies of the piece there are, and where they lie, is told beside the forms (`specimens.ts`).
 */

/** A colour as a screen shows it, in six digits after a number sign. */
export type Colour = string;

export const colour = words('a colour of six digits in quotes, as in "#c63a2c"', /^#[\da-f]{6}$/i);

/** How the outside of a form looks. */
export interface Surface {
  /** The colour that it gives back in white light. */
  readonly wash: Colour;
  /** From 0, as smooth as a mirror, to 1, as dull as chalk. */
  readonly rough: number;
  /** How much of what lies behind shows through: from 0 for nothing, and less than 1. What is clear throws no shadow. */
  readonly clear: number;
  /** How much light it gives of its own, beside what white paper gives back in the light of the lamp. */
  readonly glow: number;
  /** A pattern from the kit, such as the one of glass that is full of small cracks. */
  readonly look?: string;
  /** How wide the pattern is before it begins again, in metres. Without this it goes by the specimen. */
  readonly wide?: number;
}

/** How something level looks that goes on past what is told of it. Nothing shows through it, and it gives no light. */
export type Ground = Pick<Surface, 'wash' | 'rough' | 'look' | 'wide'>;

/** The numbers of a surface that a recipe may leave out. */
const PLAIN = { rough: 0.5, clear: 0, glow: 0 } as const;

const share = number('a share, from 0 to 1', (share) => share >= 0 && share <= 1);
const most = number('a share, from 0 and less than 1', (share) => share >= 0 && share < 1);
const light = number('a number, 0 or more', (light) => light >= 0);
const moreThanNothing = number('a number, more than 0', (number) => number > 0);

export const surface = {
  wash: colour,
  rough: optional(share, PLAIN.rough),
  clear: optional(most, PLAIN.clear),
  glow: optional(light, PLAIN.glow),
  look: optional(name),
  wide: optional(metres),
} as const;

const { wash, rough, look, wide } = surface;
export const ground: Reader<Ground> = record<Ground>({ wash, rough, look, wide });

/** How long something is along each axis, in words that say of what. */
export function sides(words: string): Reader<Point> {
  return andThen(three(words), (sides, given) => {
    return sides.every((side) => side > 0) ? sides : refuse(given, `Give ${words}, each more than 0.`);
  });
}

const place = three('three distances [x, y, z], in metres from the middle of the piece');
const middle: Point = [0, 0, 0];

export const seed = number('a whole number, 0 or more', (seed) => Number.isSafeInteger(seed) && seed >= 0);

/** How many of something there are, up to the most that anybody could mean. */
export function howMany(most: number): Reader<number> {
  return number(`a whole number from 1 to ${most}`, (many) => {
    return Number.isInteger(many) && many >= 1 && many <= most;
  });
}

export interface Ball {
  readonly ball: { readonly at: Point; readonly radius: number };
}

/** A ball that is drawn out, or pressed flat, along the line between its two ends. */
export interface Egg {
  readonly egg: { readonly from: Point; readonly to: Point; readonly radius: number };
}

/** A rod with a round cap on each end. */
export interface Rod {
  readonly rod: {
    readonly from: Point;
    readonly to: Point;
    readonly radius: number;
    /** Its radius at the far end, where that is another. */
    readonly end?: number;
  };
}

/** The smallest solid with flat sides that holds all these corners. */
export interface Solid {
  readonly solid: { readonly corners: readonly Point[] };
}

/** A block that was cut out of something. Its edges and corners are a little worn, each by an amount of its own. */
export interface Block {
  readonly block: {
    /** How far it reaches from its middle along each axis. */
    readonly box: Point;
    /** How much is worn off an edge, more or less. */
    readonly worn: number;
    /** How much has broken off at one or two of its corners. */
    readonly broken?: number;
    readonly seed: number;
  };
}

/** A thread that runs smoothly through some places. */
export interface Thread {
  readonly thread: {
    readonly through: readonly Point[];
    readonly radius: number;
    /** Its radius at the far end, where that is another. */
    readonly end?: number;
    /** Whether it comes back to its start. */
    readonly closed: boolean;
  };
}

/** A thread that wanders about inside of a ball, or of an egg along z, and never leaves it. */
export interface Tangle {
  readonly tangle: {
    readonly within: number;
    /** How far the egg reaches along z, where that is another distance. */
    readonly long?: number;
    /** How long the thread is, and how far it runs before it has turned away. */
    readonly length: number;
    readonly bend: number;
    readonly radius: number;
    readonly seed: number;
  };
}

/** Many dots of light, placed by rule. They keep their size in the picture. */
export interface Dots {
  readonly dots: {
    readonly count: number;
    readonly at: Point;
    /** How large a dot is, in pixels of a picture that is 720 high. */
    readonly pixels: number;
    /**
     * How far from `at` they lie: anywhere in a ball, or round the shell where an electron most likely is. The number of
     * the shell says how thick that is, and more shells are thinner.
     */
    readonly within?: number;
    readonly shell?: { readonly radius: number; readonly number: number };
    readonly seed: number;
  };
}

/** A block that has grown together out of grains, as rock has. Each grain has flat sides, and all of them fill the block. */
export interface Grains {
  readonly grains: {
    /** How far the block reaches from its middle along each axis. */
    readonly box: Point;
    readonly count: number;
    readonly seed: number;
    readonly sorts: readonly SortOfGrain[];
  };
}

export interface SortOfGrain extends Surface {
  readonly name: string;
  /** Its share of the block, beside those of the others. They need not come to 1. */
  readonly share: number;
  /** How large its grains are beside those of the others. */
  readonly size: number;
}

/** One form, and how it looks. */
export type Form = (Surface & (Ball | Egg | Rod | Solid | Block | Thread | Tangle | Dots)) | Grains;

const FEWEST_CORNERS = 4;
/** A page names a grain by one byte. */
const MOST_GRAINS = 256;

const dots = andThen(
  record<Dots['dots']>({
    count: howMany(100_000),
    at: optional(place, middle),
    pixels: optional(
      number('pixels, more than 0', (pixels) => pixels > 0),
      1.5,
    ),
    within: optional(metres),
    shell: optional(record({ radius: metres, number: howMany(9) })),
    seed: optional(seed, 1),
  }),
  (dots, given) => {
    if ((dots.within === undefined) !== (dots.shell === undefined)) return dots;
    return refuse(given, 'Say where the dots lie, by one of the two: "within" or "shell".');
  },
);

const yesOrNo: Reader<boolean> = (given) => {
  return typeof given.value === 'boolean' ? given.value : refuse(given, 'Give true or false.');
};

export const form: Reader<Form> = oneForm<Form>({
  ball: record<Surface & Ball>({
    ball: record({ at: optional(place, middle), radius: metres }),
    ...surface,
  }),
  egg: record<Surface & Egg>({ egg: record({ from: place, to: place, radius: metres }), ...surface }),
  rod: record<Surface & Rod>({
    rod: record<Rod['rod']>({ from: place, to: place, radius: metres, end: optional(metres) }),
    ...surface,
  }),
  solid: record<Surface & Solid>({
    solid: record({ corners: list(place, FEWEST_CORNERS) }),
    ...surface,
  }),
  block: record<Surface & Block>({
    block: record<Block['block']>({
      box: sides('how far the block reaches along each axis [x, y, z], in metres'),
      worn: metres,
      broken: optional(metres),
      seed: optional(seed, 1),
    }),
    ...surface,
  }),
  thread: record<Surface & Thread>({
    thread: record<Thread['thread']>({
      through: list(place, 2),
      radius: metres,
      end: optional(metres),
      closed: optional(yesOrNo, false),
    }),
    ...surface,
  }),
  tangle: record<Surface & Tangle>({
    tangle: record<Tangle['tangle']>({
      within: metres,
      long: optional(metres),
      length: metres,
      bend: metres,
      radius: metres,
      seed: optional(seed, 1),
    }),
    ...surface,
  }),
  dots: record<Surface & Dots>({ dots, ...surface }),
  grains: record<Grains>({
    grains: record<Grains['grains']>({
      box: sides('how far the block reaches along each axis [x, y, z], in metres'),
      count: howMany(MOST_GRAINS),
      seed: optional(seed, 1),
      sorts: eachNamed(
        record<SortOfGrain>({
          name: { field: 'sort', reader: name },
          share: moreThanNothing,
          size: optional(moreThanNothing, 1),
          ...surface,
        }),
      ),
    }),
  }),
});
