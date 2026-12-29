import { substance } from './any-part.ts';
import { type Colour, colour } from './buildings.ts';
import { type Sureness, sureness } from './evidence.ts';
import { metres } from './places.ts';
import { type Offset, offset } from './plane.ts';
import {
  andThen,
  type Given,
  inside,
  list,
  name,
  number,
  oneOf,
  optional,
  type Reader,
  record,
  refuse,
  say,
} from './reading.ts';
import type { Terms } from './release.ts';
import { type Life, life } from './time/life.ts';

/*
 * A way that goes over the ground instead of on it: a bridge over a river, a road on posts, a path from roof to roof.
 *
 * A recipe gives what a map and a few words tell of it: the line of its deck and how high that lies, how wide it is, where
 * its towers stand, and what holds it. How far a cable sags, where its ropes hang, how many posts there are and what a
 * tower is like follow from that, in the same way for every bridge (`kit/templates/bridge`).
 */
export interface Bridge {
  readonly name: string;
  /** Places on the middle of its deck, in order, from one end to the other. */
  readonly along: readonly DeckPlace[];
  /** Whether the deck goes on smoothly in these places, to the side as well as up and down, or bends in each of them. */
  readonly bends: 'smoothly' | 'sharply';
  /** How wide the deck is, and how deep it is with the beams under it, in metres. */
  readonly width: number;
  readonly deep: number;
  /** What holds the deck at and between its towers. Everywhere else it stands on posts or on walls. */
  readonly heldBy: readonly Holder[];
  readonly standsOn: 'posts' | 'walls';
  /** How far one post stands from the next, in metres. */
  readonly apart: number;
  /** A frame has legs of steel or concrete with bars between them. A gate is a wall of stone, with arches for the way. */
  readonly towers: 'frames' | 'gates';
  /** How far to the right of the middle each row of cables hangs, in metres. Without this, one hangs over either edge. */
  readonly aside?: readonly number[];
  readonly material?: string;
  /** The colour of what holds it. */
  readonly colour?: Colour;
  /** Lamps hang along its cables, and shine at night. */
  readonly lit?: true;
  /** What lies on the deck, by the name of a look that the ground has for its layers. Without this, a road. */
  readonly look: string;
  /** When it is there. Without this, for as long as the ground is. */
  readonly life?: Life;
  /** How sure it is, where that differs from what the evidence of the ground says of its bridges. */
  readonly sure?: Sureness;
}

/** What can hold a deck. All but an arch need a tower. */
export const HOLDERS = ['cables', 'stays', 'truss', 'arch'] as const;
export type Holder = (typeof HOLDERS)[number];

export interface DeckPlace {
  readonly at: Offset;
  /** How high the deck lies there, in metres above the ball of the body, as the heights of the ground are told. */
  readonly height: number;
  /** A tower stands there, and its top lies so high. */
  readonly tower?: number;
  /** The cables end there. Where no place says so, they end where the bridge does. */
  readonly anchor?: true;
  /**
   * An arch has its highest point there, so high. It springs from the place before this one, and comes down at the next.
   */
  readonly arch?: number;
}

const height = number('metres above the ball of the body', Number.isFinite);

const yes: Reader<true> = (given) => {
  return given.value === true ? true : refuse(given, 'Give "true", or leave it out.');
};

const deckPlace = andThen(
  record<DeckPlace>({
    at: offset,
    height,
    tower: optional(height),
    anchor: optional(yes),
    arch: optional(height),
  }),
  (place, given) => {
    if (place.tower === undefined || place.tower > place.height) return place;
    const said = `This tower ends at ${place.tower} m, and the deck lies at ${place.height} m. A tower rises over its deck. Give more.`;
    return say(inside(given, 'tower'), said);
  },
);

/** How far apart posts stand of which nobody has said it, in metres. */
const USUALLY_APART = 25;

export function bridge(terms: Terms): Reader<Bridge> {
  const fields = record<Bridge>({
    name,
    along: list(deckPlace, 2),
    bends: optional(oneOf('smoothly', 'sharply'), 'smoothly'),
    width: metres,
    deep: metres,
    heldBy: optional(list(oneOf(...HOLDERS), 0), []),
    standsOn: optional(oneOf('posts', 'walls'), 'posts'),
    apart: optional(metres, USUALLY_APART),
    towers: optional(oneOf('frames', 'gates'), 'frames'),
    aside: optional(list(number('metres to the right of the middle', Number.isFinite))),
    material: optional(substance('Where nobody knows what a bridge is made of, leave "material" out.')),
    colour: optional(colour),
    lit: optional(yes),
    look: optional(name, 'asphalt'),
    life: optional(life(terms)),
    sure: optional(sureness),
  });
  return andThen(fields, (bridge, given) => {
    leadsOver(bridge, given);
    hasWhatHoldsIt(bridge, given);
    return bridge;
  });
}

/** Refuses a bridge that leads nowhere. */
function leadsOver({ along }: Bridge, given: Given): void {
  const again = along.findIndex(({ at }, place) => {
    const before = along[place - 1]?.at;
    return before !== undefined && before[0] === at[0] && before[1] === at[1];
  });
  if (again < 0) return;
  say(
    inside(given, 'along', again, 'at'),
    'This is the same place as the one before it. Leave one of them out.',
  );
}

/** Refuses cables without a tower, and an arch without its highest point. */
function hasWhatHoldsIt({ along, heldBy }: Bridge, given: Given): void {
  const hung = heldBy.findIndex((holder) => holder !== 'arch');
  if (hung >= 0 && along.every(({ tower }) => tower === undefined)) {
    const said = `This deck is held by "${heldBy[hung]}", and that begins at the top of a tower. Give one of its places a "tower": how high the top of it lies.`;
    say(inside(given, 'held by', hung), said);
  }
  const arch = along.findIndex((place) => place.arch !== undefined);
  const isHeld = heldBy.includes('arch');
  if (isHeld && arch < 0) {
    const said =
      'This deck is held by an arch, and no place says how high that is. Give the place in the middle of the arch an "arch": how high its highest point lies.';
    say(inside(given, 'held by'), said);
  }
  if (arch < 0) return;
  if (!isHeld) say(inside(given, 'along', arch, 'arch'), 'Say in "held by" that an "arch" holds this deck.');
  if (arch > 0 && along.at(-1)?.arch === undefined) return;
  const at = arch > 0 ? along.length - 1 : 0;
  const said =
    'An arch springs from the place before its highest point, and comes down at the next. Give a place on either side of this one.';
  say(inside(given, 'along', at, 'arch'), said);
}

/** How high the highest part of a bridge lies, in metres above the ball. */
export function topOf({ along }: Bridge): number {
  return Math.max(...along.flatMap(({ height, tower = height, arch = height }) => [height, tower, arch]));
}
