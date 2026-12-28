import { areOpposite, type Carrier, metres, type Pair, pair } from './places.ts';
import {
  andThen,
  type Given,
  inside,
  list,
  name,
  oneForm,
  optional,
  type Reader,
  record,
  refuse,
  say,
} from './reading.ts';

/**
 * A line round a piece of a globe, as three places or more. Each is joined to the next by the shortest way along the
 * globe, and the last to the first. Inside is the smaller of the two sides.
 */
export type Outline = readonly Pair[];

export const outline: Reader<Outline> = andThen(list(pair, 3), (places, given) => {
  areJoined([...places, ...places.slice(0, 1)], given);
  return places;
});

/** Two places on a globe or more, in a row. Each is joined to the next by the shortest way. */
export const row: Reader<readonly Pair[]> = andThen(list(pair, 2), (places, given) => {
  areJoined(places, given);
  return places;
});

/** Refuses a row in which a place lies right across the globe from the next. */
function areJoined(places: readonly Pair[], given: Given): void {
  const at = places.slice(1).findIndex((next, at) => areOpposite(places[at] as Pair, next));
  if (at < 0) return;
  const said =
    'This place and the next lie right across the globe from each other, so no way between them is the shortest. Put another place between the two.';
  say(inside(given, at), said);
}

/** How far something reaches: over the whole of a thing, over a piece of its ground, or over a ring round its middle. */
export type Reach = 'everywhere' | InCircle | InOutline | InRing;

interface InCircle {
  readonly circle: { readonly middle: Pair; readonly radius: number };
  readonly plate?: Carrier;
}

interface InOutline {
  readonly outline: Outline;
  readonly plate?: Carrier;
}

interface InRing {
  readonly ring: { readonly inner: number; readonly outer: number };
}

export const reach: Reader<Reach> = everywhereOr(
  oneForm<Exclude<Reach, 'everywhere'>>({
    circle: record<InCircle>({ circle: record({ middle: pair, radius: metres }), plate: optional(name) }),
    outline: record<InOutline>({ outline, plate: optional(name) }),
    ring: record<InRing>({
      ring: andThen(record({ inner: metres, outer: metres }), (ring, given) => {
        return ring.inner < ring.outer
          ? ring
          : refuse(given, 'Give an "outer" that is more than the "inner".');
      }),
    }),
  }),
);

/** Reads the word "everywhere", or a record that says where. */
export function everywhereOr<Where>(somewhere: Reader<Where>): Reader<'everywhere' | Where> {
  return (given) => {
    if (given.value === 'everywhere') return 'everywhere';
    return typeof given.value === 'object'
      ? somewhere(given)
      : refuse(given, 'Give the word everywhere, or a record that says where.');
  };
}
