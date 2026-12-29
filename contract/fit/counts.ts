import type { ShareByDate } from '../amounts.ts';
import { goesOver } from '../change.ts';
import { withCommas } from '../checked.ts';
import type { GroundCrowd } from '../ground-crowds.ts';
import { growsFrom } from '../growth.ts';
import type { MapLayer } from '../parts.ts';
import type { Terms } from '../release.ts';
import { finestPixel } from '../tiles.ts';
import { addSpan, compareDates, compareSpans, type ExactDate, type Span } from '../time/dates.ts';
import { type Flow, paceAt } from '../time/flow.ts';
import { groundsIn, largestGround } from './ground.ts';
import type { Faults, Held, Records } from './records.ts';

/* Whatever a recipe gives counts for something. What counts for nothing is refused, and not passed over in silence. */

/** An entry of a list in order of date. It takes over from the one before it, at its date or over some time from then on. */
interface Entry {
  readonly date?: Dated;
  readonly takes?: Span;
}

/** A date without its doubt. Whether something counts goes by the date alone. */
interface Dated {
  readonly date: ExactDate;
}

/** A life, with what a message calls that which lives it. */
interface Lived {
  readonly life: { readonly start: Dated; readonly end?: Dated };
  readonly called: string;
  /** What a message says is over at the end of it, where that is something else. */
  readonly over?: string;
}

/**
 * Each entry of a list counts at some date of a life. It counts until the next one takes over, and from the date that
 * is given for it. That is its own, or the one before it in a list that goes from each entry to the next.
 */
function* everyOne(
  held: Held<unknown>,
  path: readonly (string | number)[],
  entries: readonly Entry[],
  countsFrom: (at: number) => Dated | undefined,
  { life: { start, end }, called, over = called }: Lived,
  { calendar }: Terms,
): Faults {
  for (const at of entries.keys()) {
    const [from, next] = [countsFrom(at), entries[at + 1]];
    const until = next?.date && (next.takes ? addSpan(next.date.date, next.takes) : next.date.date);
    if (until && compareDates(until, start.date) <= 0) {
      const said = `This counts for nothing: ${called} starts on ${calendar.inWords(start.date)}, and by then the next one has taken over. Correct the dates, or take this out.`;
      yield held.wrong([...path, at], said);
    } else if (from && end && compareDates(from.date, end.date) >= 0) {
      const said = `This counts for nothing: ${over} ends on ${calendar.inWords(end.date)}, and this comes later. Correct the dates, or take this out.`;
      yield held.wrong([...path, at], said);
    }
  }
}

/** Every phase of a ball, every key of a map, every share and every line is seen at some date of what it belongs to. */
export function* partsCount({ things, happenings, parts }: Records, terms: Terms): Faults {
  const lives = new Map([...things, ...happenings].map(({ value: { id, life } }) => [id, life]));
  for (const held of parts) {
    const part = held.value;
    const life = part.life ?? lives.get(part.of);
    if (!life) continue;
    const lived = { life, called: part.life ? 'this part' : 'what it shows' };
    if (part.kind === 'body') {
      yield* everyOne(held, ['phases'], part.phases, (at) => part.phases[at]?.date, lived, terms);
    }
    if (part.kind === 'map on a globe') {
      for (const [at, layer] of part.layers.entries()) {
        yield* everyOne(held, ['layers', at, 'keys'], layer.keys, keysCount(layer), lived, terms);
      }
    }
    if (part.kind === 'swarm' || part.kind === 'cloud' || part.kind === 'catalogue') {
      const { there = [] } = part;
      yield* everyOne(held, ['there'], there, onTheWay(there), lived, terms);
    }
    if (part.kind === 'ground') {
      for (const [path, there, lived] of sharesIn(part.crowds, life)) {
        yield* everyOne(held, path, there, onTheWay(there), lived, terms);
      }
    }
    if (part.kind === 'lines') {
      for (const [at, line] of part.lines.entries()) {
        const [first] = ('points' in line && line.dates) || [];
        // The line may have reached its first points before the part starts, and its last ones never.
        if (first)
          yield* everyOne(held, ['lines', at, 'dates'], [{ date: first }], () => first, lived, terms);
      }
    }
  }
}

/** Every list of shares of the crowds on a ground, with the life of what it is told of. */
function* sharesIn(
  crowds: readonly GroundCrowd[],
  life: Lived['life'],
): Generator<[(string | number)[], readonly ShareByDate[], Lived]> {
  for (const [c, crowd] of crowds.entries()) {
    const own = crowd.life ?? life;
    if (crowd.there) yield [['crowds', c, 'there'], crowd.there, { life: own, called: 'this crowd' }];
    for (const [g, group] of crowd.groups.entries()) {
      if (!group.there) continue;
      const lived = { life: group.life ?? own, called: 'this group' };
      yield [['crowds', c, 'groups', g, 'there'], group.there, lived];
    }
  }
}

function keysCount(layer: MapLayer): (at: number) => Dated | undefined {
  const { keys } = layer;
  return goesOver(layer) ? onTheWay(keys) : (at) => keys[at]?.date;
}

/** What goes from each key to the next is on its way to a key from the date of the one before it. */
function onTheWay(keys: readonly Entry[]): (at: number) => Dated | undefined {
  return (at) => keys[Math.max(at - 1, 0)]?.date;
}

/**
 * Every size that a thing gives is one that it has, or one that it is on its way to or from. What grows with its age has an
 * age at each of them.
 */
export function* sizesCount({ things }: Records, terms: Terms): Faults {
  for (const held of things) {
    const { life, reach } = held.value;
    if (!reach) continue;
    const { sizes } = reach;
    const path = ['reach', 'sizes'];
    const isInSteps = (at: number) => growsFrom(reach, at) === 'in steps';
    const from = (at: number) => sizes[at === 0 || isInSteps(at - 1) ? at : at - 1]?.date;
    yield* everyOne(held, path, sizes, from, { life, called: 'this thing' }, terms);
    const { date } = life.start;
    const ageless = sizes.findLastIndex((size) => size.date && compareDates(size.date.date, date) <= 0);
    if (ageless < 0 || growsFrom(reach, ageless) !== 'with its age') continue;
    const said = `This thing starts on ${terms.calendar.inWords(date)}, and what grows with its age has a size to grow from only after that. Give this size a later date.`;
    yield held.wrong([...path, ageless, 'date'], said);
  }
}

/** Every key of an orbit or of a turn says how that goes on some date, or what it is on its way to or from. */
export function* roundsCount({ things }: Records, terms: Terms): Faults {
  for (const held of things) {
    const { life, place, frame } = held.value;
    const lived = { life, called: 'this thing' };
    if (place && 'orbit' in place && 'keys' in place.orbit) {
      const { keys } = place.orbit;
      yield* everyOne(held, ['place', 'orbit', 'keys'], keys, onTheWay(keys), lived, terms);
    }
    if (frame.turn && 'keys' in frame.turn) {
      const { keys } = frame.turn;
      yield* everyOne(held, ['frame', 'turn', 'keys'], keys, onTheWay(keys), lived, terms);
    }
  }
}

/** Every turn of a plate is part of how it moves while the ground is there. Before its first turn a plate rests. */
export function* turnsCount(records: Records, terms: Terms): Faults {
  const { under, livesOfGround } = groundsIn(records);
  for (const held of records.parts) {
    if (held.value.kind !== 'map on a globe') continue;
    const lives = livesOfGround(under(held.value.of) ?? '');
    const [first, last] = [lives[0], lives.at(-1)];
    if (!first) continue;
    const lived = { life: { ...last, start: first.start }, called: 'the ground under it' };
    for (const [at, { turns }] of held.value.plates.entries()) {
      const before = (at: number) => turns[at - 1]?.date;
      yield* everyOne(held, ['plates', at, 'turns'], turns, before, lived, terms);
    }
  }
}

/**
 * Every step of a flow is part of how fast time runs while its thing is there, and no later than at the present. It counts
 * from the date of the one before it, because the pace is on its way to it from there.
 */
export function* flowsCount({ things }: Records, terms: Terms): Faults {
  for (const held of things) {
    const { life, flow = [] } = held.value;
    const steps = flow.map(({ date }) => ({ date: { date } }));
    const lived = life.end
      ? { life, called: 'the thing' }
      : { life: { ...life, end: { date: terms.present } }, called: 'the thing', over: 'the release' };
    const unseen = [...everyOne(held, ['flow'], steps, (at) => steps[at - 1]?.date, lived, terms)];
    yield* unseen;
    if (unseen.length > 0) continue;
    for (const at of changingNothing(flow)) {
      const said =
        'This changes nothing: without it, time would run as fast at this date. Give another pace, or take this out.';
      yield held.wrong(['flow', at], said);
    }
    for (const [at, { pace, close }] of flow.entries()) {
      if (!close || compareSpans(close.pace, pace) < 0) continue;
      const said =
        'From close by, time runs slower than from afar. Give less than the pace of this step, or take "close" out.';
      yield held.wrong(['flow', at, 'close', 'pace'], said);
    }
  }
}

/**
 * The places of the steps that a flow can do without. It stays the same where all of them are taken out together. One that
 * says how time runs from close by is none of them, and neither is the one before it or after it.
 */
function changingNothing(flow: Flow): number[] {
  const found: number[] = [];
  let left = flow;
  for (const [at, step] of [...flow.entries()].reverse()) {
    const others = left.filter((other) => other !== step);
    const here = left.indexOf(step);
    const isByClose = left.slice(Math.max(0, here - 1), here + 2).some(({ close }) => close);
    if (others.length === 0 || isByClose || compareSpans(paceAt(others, step.date), step.pace) !== 0)
      continue;
    left = others;
    found.push(at);
  }
  return found;
}

/** Two digits of a length, and never less than the length, so that a recipe may give what the message says. */
function roundedUp(length: number): string {
  const step = 10 ** (Math.floor(Math.log10(length)) - 1);
  return (Math.ceil(length / step) * step).toPrecision(2);
}

/** A map is no finer than its globe can be cut, and what it shows is no larger than that globe. */
export function* detailsCount(records: Records): Faults {
  const { under, ballOf } = groundsIn(records);
  for (const held of records.parts) {
    if (held.value.kind !== 'map on a globe') continue;
    const ball = ballOf(under(held.value.of));
    if (!ball) continue;
    const radius = largestGround(ball.phases);
    const [finest, across] = [finestPixel(radius), 2 * radius];
    if (held.value.detail < finest) {
      const said = `The ground here is cut no finer than ${roundedUp(finest)} metres. Give the size of the smallest thing that the map shows, and no less than that.`;
      yield held.wrong(['detail'], said);
    }
    if (held.value.detail > across) {
      const said = `This is wider than the whole globe, which is ${withCommas(across)} metres across. Give the size of the smallest thing that the map shows.`;
      yield held.wrong(['detail'], said);
    }
  }
}
