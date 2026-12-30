import { type Effect, effect } from './effects.ts';
import { type Evidence, evidenceFor } from './evidence.ts';
import { type Id, id } from './names.ts';
import { type Carrier, metres, NO_PLATE, type Pair, pair } from './places.ts';
import { andThen, inside, list, name, optional, type Reader, record, say } from './reading.ts';
import type { Terms } from './release.ts';
import { everywhereOr } from './shapes.ts';
import { type NameByDate, names, rank } from './things.ts';
import { type Clock, readTick } from './time/clocks.ts';
import { addSpan } from './time/dates.ts';
import type { DateWithDoubt } from './time/given.ts';
import { date, type Life, life } from './time/life.ts';

/** Something that took place. It may have a picture, which its parts give, or none. */
export interface Happening {
  readonly id: Id;
  readonly names: readonly NameByDate[];
  /** When it took place. A moment lasts for the nanosecond that begins at its date. */
  readonly life: Life;
  readonly where: 'everywhere' | Spot;
  readonly rank: number;
  readonly clock?: Clock;
  /** The things that it began, and those that it ended. */
  readonly begins: readonly Id[];
  readonly ends: readonly Id[];
  /** What it changed in other things. */
  readonly effects: readonly Effect[];
  readonly evidence: readonly Evidence[];
  readonly account: string;
}

/** A thing, or one place on its ground. */
export interface Spot {
  /** Optional width of the search arrival over fixed ground in metres. */
  readonly width?: number;
  readonly thing: Id;
  readonly ground?: Pair;
  readonly plate?: Carrier;
}

const spot: Reader<Spot> = andThen(
  record<Spot>({ width: optional(metres), thing: id, ground: optional(pair), plate: optional(name) }),
  (spot, given) => {
    if (spot.width !== undefined && (!spot.ground || (spot.plate !== undefined && spot.plate !== NO_PLATE))) {
      return say(inside(given, 'width'), 'A search width needs a fixed place on the ground.');
    }
    if (spot.ground || spot.plate === undefined) return spot;
    return say(
      inside(given, 'plate'),
      'A plate carries a place. Give that place as "ground", or leave the "plate" out.',
    );
  },
);

export function happening(terms: Terms): Reader<Happening> {
  const fields = record<
    Omit<Happening, 'life' | 'clock'> & { moment?: DateWithDoubt; life?: Life; clock?: ClockInRecipe }
  >({
    id: { field: 'happening', reader: id },
    names: names(terms),
    moment: optional(date(terms)),
    life: optional(life(terms)),
    where: everywhereOr(spot),
    rank,
    clock: optional(clock(terms)),
    begins: optional(list(id, 0), []),
    ends: optional(list(id, 0), []),
    effects: optional(list(effect(terms), 0), []),
    evidence: evidenceFor('names', 'moment', 'life', 'where', 'clock', 'begins', 'ends', 'effects'),
    account: optional(name, terms.account),
  });
  return andThen(fields, ({ moment, life, clock, ...rest }, given) => {
    if ((moment === undefined) === (life === undefined)) {
      return say(given, 'Give this happening either a "moment" or a "life" with a "start" and an "end".');
    }
    const when = life ?? momentary(moment as DateWithDoubt);
    return { ...rest, life: when, ...(clock && { clock: { zero: when.start, ...clock } }) };
  });
}

function momentary({ date, doubt }: DateWithDoubt): Life {
  return { start: { date, doubt }, end: { date: addSpan(date, { days: 0, nanoseconds: 1 }), doubt } };
}

/** Where a recipe does not say when tick 0 of a clock falls, it falls at the start of the happening. */
type ClockInRecipe = Omit<Clock, 'zero'> & { readonly zero?: DateWithDoubt };

function clock(terms: Terms): Reader<ClockInRecipe> {
  return record<ClockInRecipe>({
    name,
    tick: (given) => {
      const { fault } = readTick(given.value);
      return fault === undefined ? (given.value as number | string) : say(given, fault);
    },
    zero: optional(date(terms)),
  });
}
