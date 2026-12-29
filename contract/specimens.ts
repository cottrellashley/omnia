import { type Evidence, evidenceFor } from './evidence.ts';
import { type Colour, colour, type Form, form, type Ground, ground, howMany, seed, sides } from './forms.ts';
import { type Id, id } from './names.ts';
import { metres, type Point, three } from './places.ts';
import {
  andThen,
  inside,
  list,
  name,
  number,
  oneForm,
  oneOf,
  optional,
  type Reader,
  record,
  refuse,
  say,
} from './reading.ts';
import type { Terms } from './release.ts';
import { type NameByDate, names } from './things.ts';

/*
 * A sample of matter: a cube of rock, a drop of a pond, a molecule, an atom. It is made once, and serves wherever a
 * material leads to it. It stands for many of its kind, and is never the very matter of one place. So it belongs to no
 * thing, and has a record of its own beside them.
 *
 * It is made of pieces. Each is a few forms that move together, and as many copies of them as there are. All motion in it
 * follows from the beat alone, and ends each beat as it began. So nothing has to be worked out while a person watches,
 * and nothing in it depends on the date.
 *
 * Below what has been measured there is nothing to take a sample of. A specimen is a labelled diagram there.
 */

export interface Specimen {
  readonly id: Id;
  /** What a visitor reads. */
  readonly names: readonly NameByDate[];
  /** A true picture, or a labelled diagram. */
  readonly shows: 'picture' | 'diagram';
  /** How far everything in it lies from its middle at most, in metres. */
  readonly reach: number;
  /**
   * How far above its middle, along z, the surface lies that it is cut from, in metres. That side of it looks as the
   * outside of its material does, so it can open in a wall. Without this it is not cut from any surface.
   */
  readonly top?: number;
  /**
   * How that surface looks all round it, where many small things make it up: the gravel of a roof, the blades of a lawn.
   * Round one block nobody tells it, because the surface looks as the block does. Without this it stays as it was drawn.
   */
  readonly surface?: Ground;
  /** Where the way goes on. Without this, nobody has made what lies further down, or the way ends here. */
  readonly next?: Next;
  /** What fills the space between its pieces. */
  readonly medium: Medium;
  /**
   * How much true time goes by in it from one beat to the next, in seconds. The picture tells from this how much it is
   * slowed. Without it nothing in it moves, or how fast that goes means nothing.
   */
  readonly oneBeat?: number;
  readonly pieces: readonly Piece[];
  /** What is written into the picture. */
  readonly words: readonly Label[];
  readonly evidence: readonly Evidence[];
  readonly account: string;
}

/** The sample that opens inside another one. */
export interface Next {
  readonly specimen: Id;
  /** Where its middle lies, in metres from the middle of the outer one. Its axes lie as those of the outer one do. */
  readonly at: Point;
}

/**
 * A sample opens inside one that reaches at least so many times as far. So the outer one has left the picture before the
 * next but one comes in, and no picture shows more than two of them.
 */
export const TIMES_SMALLER = 8;

/** What lies behind everything in a sample, and between. */
export interface Medium {
  /** Its colour away from the lamp, and toward the lamp. */
  readonly dark: Colour;
  readonly light: Colour;
  /** How far away something is half lost in it, in metres. Without this it is clear. */
  readonly sight?: number;
}

/** Some forms that keep together, and the copies of them. */
export interface Piece {
  readonly name?: string;
  readonly madeOf: readonly Form[];
  /**
   * Where the copies lie. Each arrangement lays out copies of all that the ones after it make. Without any there is one
   * copy, in the middle.
   */
  readonly copies: readonly Arrangement[];
  readonly moves: Moves;
  /**
   * What happens to a copy that stands between the eye and what the picture is about. It stays, it makes way, or it is
   * cut open as if by a knife.
   */
  readonly inTheWay: 'stays' | 'makes way' | 'is cut';
}

export type Arrangement = Places | Ring | Row | Lattice | Crowd | Over;

/** Copies at places of their own. */
export interface Places {
  readonly places: readonly {
    readonly at: Point;
    readonly turned?: Turned;
    /** How large the copy is beside the piece itself. */
    readonly size: number;
  }[];
}

/** So many degrees about an axis: leftward, for somebody who looks back along it to where it starts. */
export interface Turned {
  readonly about: Point;
  readonly by: number;
}

/** Copies all round the z axis, evenly. Each is moved out along x first, and then turned. */
export interface Ring {
  readonly ring: { readonly count: number; readonly radius: number };
}

/** Copies in a row. Each lies one step on from the one before it, and is turned further about the way of the row. */
export interface Row {
  readonly row: { readonly count: number; readonly step: Point; readonly turn: number };
}

/** A frame that repeats without end, as the atoms of a crystal do. Copies are shown up to so far from the middle. */
export interface Lattice {
  readonly lattice: { readonly steps: readonly [Point, Point, Point]; readonly within: number };
}

/**
 * Copies that lie anyhow and turned anyhow, and never too close to each other. They fill a box, and the same box stands
 * beside itself on every side, as far as is asked for. So a crowd has no edge, and a page holds only one box of it.
 */
export interface Crowd {
  readonly crowd: {
    readonly count: number;
    /** How long the box is along each axis. */
    readonly box: Point;
    /** How near the middles of two copies may come to each other. */
    readonly apart: number;
    /** How far round the middle no copy lies, so that something else can stand there. */
    readonly free?: number;
    /** How far from the middle the boxes go on. Without this there is the one box. */
    readonly within?: number;
    /** Whether each copy is turned its own way. */
    readonly turned: boolean;
    readonly seed: number;
  };
}

/** Copies spread evenly over a ball, or over an egg along z. The z axis of each points outward. */
export interface Over {
  readonly over: { readonly count: number; readonly radius: number; readonly long?: number };
}

/** How the copies of a piece move on the beat. Each does so at its own moment, unless all keep step. */
export interface Moves {
  /** How far a copy strays from its place, on a closed path of its own. */
  readonly stray?: number;
  /** How far it swings to and fro, in degrees. Without an axis each swings about axes of its own. */
  readonly rock?: { readonly by: number; readonly about?: Point };
  /** How often it goes round in one beat. A minus sign turns it the other way. */
  readonly spin?: { readonly about: Point; readonly turns: number };
  /** By what share it grows and shrinks. */
  readonly swell?: number;
  /** A wave that runs along each thread of the piece, from its start to its end. */
  readonly wave?: {
    /** The axis that it goes out along, to both sides, and how far it does so at the end. At the start it keeps still. */
    readonly toward: Point;
    readonly aside: number;
    /** From one crest to the next, and how many crests run past in one beat. */
    readonly long: number;
    readonly runs: number;
  };
  readonly inStep: boolean;
}

/** A few words at a place. */
export interface Label {
  readonly names: readonly NameByDate[];
  readonly at: Point;
  /** The widest and the narrowest view that shows it, in metres. Without them it shows while its sample does. */
  readonly widest?: number;
  readonly narrowest?: number;
}

/** How many copies of all its pieces a page holds at most, and how many forms are in one piece. */
export const MOST_COPIES = 4_096;

const place = three('three distances [x, y, z], in metres from the middle');
const way = andThen(three('an axis as three numbers [x, y, z]'), (axis, given) => {
  if (axis.some((part) => part !== 0)) return axis;
  return refuse(given, 'An axis points somewhere. Give at least one number that is not 0.');
});
const degrees = number('degrees, from -360 to 360', (degrees) => Math.abs(degrees) <= 360);
const swing = number('degrees, from 0 to 180', (degrees) => degrees >= 0 && degrees <= 180);
const share = number('a share, from 0 to 1', (share) => share >= 0 && share <= 1);
const times = number('a number, more than 0', (times) => times > 0);
const wholeTurns = number('a whole number of times that is not 0, from -60 to 60', (turns) => {
  return Number.isInteger(turns) && turns !== 0 && Math.abs(turns) <= 60;
});
const yesOrNo: Reader<boolean> = (given) => {
  return typeof given.value === 'boolean' ? given.value : refuse(given, 'Give true or false.');
};

const steps = andThen(list(way, 3), ([first, second, third, more], given): [Point, Point, Point] => {
  if (more !== undefined) return refuse(given, 'Give three steps, one for each way that the frame repeats.');
  return [first as Point, second as Point, third as Point];
});

const arrangement: Reader<Arrangement> = oneForm<Arrangement>({
  places: record<Places>({
    places: list(
      record<Places['places'][number]>({
        at: optional(place, [0, 0, 0]),
        turned: optional(record<Turned>({ about: way, by: degrees })),
        size: optional(times, 1),
      }),
    ),
  }),
  ring: record<Ring>({
    ring: record({ count: howMany(MOST_COPIES), radius: optional(number('metres, 0 or more', isLength), 0) }),
  }),
  row: record<Row>({
    row: record({ count: howMany(MOST_COPIES), step: place, turn: optional(degrees, 0) }),
  }),
  lattice: record<Lattice>({ lattice: record({ steps, within: metres }) }),
  crowd: record<Crowd>({
    crowd: record<Crowd['crowd']>({
      count: howMany(MOST_COPIES),
      box: sides('how long the box is along each axis [x, y, z], in metres'),
      apart: metres,
      free: optional(metres),
      within: optional(metres),
      turned: optional(yesOrNo, true),
      seed: optional(seed, 1),
    }),
  }),
  over: record<Over>({
    over: record<Over['over']>({ count: howMany(MOST_COPIES), radius: metres, long: optional(metres) }),
  }),
});

function isLength(metres: number): boolean {
  return metres >= 0;
}

const moves = record<Moves>({
  stray: optional(metres),
  rock: optional(record<NonNullable<Moves['rock']>>({ by: swing, about: optional(way) })),
  spin: optional(record<NonNullable<Moves['spin']>>({ about: way, turns: wholeTurns })),
  swell: optional(share),
  wave: optional(
    record<NonNullable<Moves['wave']>>({ toward: way, aside: metres, long: metres, runs: wholeTurns }),
  ),
  inStep: optional(yesOrNo, false),
});

const piece = record<Piece>({
  name: optional(name),
  madeOf: list(form),
  copies: optional(list(arrangement, 0), []),
  moves: optional(moves, { inStep: false }),
  inTheWay: optional(oneOf('stays', 'makes way', 'is cut'), 'stays'),
});

export function specimen(terms: Terms): Reader<Specimen> {
  const whole = record<Specimen>({
    id: { field: 'specimen', reader: id },
    names: names(terms),
    shows: optional(oneOf('picture', 'diagram'), 'picture'),
    reach: metres,
    top: optional(metres),
    surface: optional(ground),
    next: optional(record<Next>({ specimen: id, at: optional(place, [0, 0, 0]) })),
    medium: record<Medium>({ dark: colour, light: colour, sight: optional(metres) }),
    oneBeat: optional(number('seconds, more than 0', (seconds) => seconds > 0)),
    pieces: list(piece),
    words: optional(
      list(
        record<Label>({
          names: names(terms),
          at: place,
          widest: optional(metres),
          narrowest: optional(metres),
        }),
        0,
      ),
      [],
    ),
    evidence: evidenceFor(
      'names',
      'shows',
      'reach',
      'top',
      'surface',
      'next',
      'medium',
      'one beat',
      'pieces',
      'words',
    ),
    account: optional(name, terms.account),
  });
  return andThen(whole, (specimen, given) => {
    const { reach, top = 0, surface, pieces } = specimen;
    if (surface && specimen.top === undefined) {
      return say(inside(given, 'surface'), 'Say how far above the middle this surface lies, in "top".');
    }
    if (surface && pieces.some(({ madeOf }) => madeOf.some((form) => 'block' in form))) {
      const said = 'A surface looks as the block does that is cut out of it. Leave this out.';
      return say(inside(given, 'surface'), said);
    }
    if (top <= reach) return specimen;
    const said = `This surface lies ${top} m from the middle, and nothing in the sample lies further from there than ${reach} m. Correct one of the two.`;
    return say(inside(given, 'top'), said);
  });
}
