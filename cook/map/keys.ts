import { isDeepStrictEqual } from 'node:util';
import type { BySpot } from '../../contract/outside.ts';
import type { MapKey } from '../../contract/parts.ts';
import { type Carrier, NO_PLATE } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';
import {
  addSpan,
  compareDates,
  compareSpans,
  type ExactDate,
  inSteps,
  type Span,
  type Stretch,
  spanBetween,
  spanOfSteps,
} from '../../contract/time/dates.ts';
import type { Life } from '../../contract/time/life.ts';
import type { LayerInBlock } from '../block.ts';
import { type OnTheWay, stepsGone, WHOLE_WAY } from '../globe/growth.ts';

/** What a layer shows from a date on. The recipe gave this key, or the cook put it between two of the recipe's. */
export interface Key {
  readonly from: ExactDate;
  /** The place in the recipe of the last key up to this date, or -1 before the first. */
  readonly given: number;
  readonly shows: OnTheWay;
  /** Whether it goes over into the next key. Otherwise it holds until then. */
  readonly blends: boolean;
  /** Where each spot goes over into the next key on a date of its own. Such a key shows nothing without that next one. */
  readonly bySpot?: BySpot;
}

/** When a key shows, and how it goes over into the next one. */
export type KeyInTime = Pick<Key, 'from' | 'blends' | 'bySpot'>;

const A_NANOSECOND = { days: 0, nanoseconds: 1 };

/** When something is there. What has not ended is there in the present instant still, which is the last of a release. */
export function stretchOf({ start, end }: Life, present: ExactDate): Stretch {
  return { from: start.date, to: end?.date ?? addSpan(present, A_NANOSECOND) };
}

/** The outlines that a plate carries in a key of a layer, or those that none does. */
export function carriedBy(carrier: Carrier, { shapes }: MapKey): Outline[] {
  return shapes.flatMap(({ plate = NO_PLATE, outline }) => (plate === carrier ? [outline] : []));
}

/**
 * Every key of all that a plate carries in a layer, or none does, for as long as the map is there. For a layer that
 * grows, `steps` says how many the cook makes on the way from each of the recipe's keys to the next. A layer that blends
 * needs none on the way: the engine draws each key and the next, and all that lies between them follows from the two.
 */
export function keysOf(
  { change, keys }: Pick<LayerInBlock, 'change' | 'keys'>,
  carrier: Carrier,
  lasts: Stretch,
  steps: readonly number[],
): Key[] {
  const all = keys.map((key, given): Given => {
    const { date, borders } = key;
    return {
      given,
      from: date?.date ?? lasts.from,
      outlines: carriedBy(carrier, key),
      ...(borders && { borders }),
    };
  });
  // Before the first key of a layer nothing of it is there, and that is something to show as well.
  const isBare = all.every(({ from }) => compareDates(lasts.from, from) < 0);
  const bare: Given = { given: -1, from: lasts.from, outlines: [] };
  return thatCount(
    (isBare ? [bare, ...all] : all).flatMap((key): Key[] => {
      const { given, from, outlines, borders } = key;
      const next = all[given + 1];
      if (change === 'grows' && next && given >= 0) return keysBetween(key, next, steps[given] ?? 1);
      const shows = { from: outlines, gone: 0, ...(borders && { borders }) };
      return [{ from, given, shows, blends: change === 'blends' && next !== undefined && given >= 0 }];
    }),
    lasts,
  );
}

interface Given extends Pick<Key, 'from' | 'given'> {
  readonly outlines: readonly Outline[];
  readonly borders?: readonly Outline[];
}

/**
 * The keys from one of the recipe's up to the next, in equal steps of the way. Each shows how far the way is at its date.
 * That differs from its even step only where a step is rounded to the nanosecond, and the whole way is a matter of
 * milliseconds.
 */
function keysBetween(key: Given, next: Given, steps: number): Key[] {
  const way = inSteps(spanBetween(key.from, next.from));
  const all = Array.from({ length: steps }, (_, step): Key => {
    const after = spanOfSteps(way * BigInt(stepsGone(step, steps)), BigInt(WHOLE_WAY));
    const gone = Number(inSteps(after) * BigInt(WHOLE_WAY)) / Number(way);
    return {
      from: addSpan(key.from, after),
      given: key.given,
      shows: { from: key.outlines, to: next.outlines, gone: Math.round(gone) },
      blends: true,
    };
  });
  // Where the finest steps of time between two keys are fewer than the steps of the way, some of these get one date.
  return all.filter(({ from }, at) => compareDates(from, (all[at + 1] ?? next).from) < 0);
}

/**
 * Leaves out the keys that are over before a stretch begins, those after its end that nothing in it goes over into, and
 * those at which nothing changes.
 */
function thatCount(keys: readonly Key[], { from, to }: Stretch): Key[] {
  const first = keys.findLastIndex((key) => compareDates(key.from, from) <= 0);
  const later = keys.findIndex((key) => compareDates(key.from, to) >= 0);
  const end = later < 0 ? keys.length : later + (keys[later - 1]?.blends ? 1 : 0);
  // A key at which nothing changes would take a place in the levels in time from one at which something does.
  const kept = keys.slice(first, end).filter((key, at, all) => {
    const [before, next] = [all[at - 1], all[at + 1]];
    if (!before || !isDeepStrictEqual(before.shows, key.shows)) return true;
    // One that goes over into something else is where that begins, so it stays.
    return key.blends && next !== undefined && !isDeepStrictEqual(key.shows, next.shows);
  });
  // What the last one would go over into is not there, and by then nobody looks.
  return kept.map((key, at) => (at === kept.length - 1 ? { ...key, blends: false } : key));
}

/** The first instant that the keys of a layer do not serve. */
export function endOf(keys: readonly Key[], { to }: Stretch): ExactDate {
  const last = keys.at(-1)?.from ?? to;
  return compareDates(last, to) < 0 ? to : addSpan(last, A_NANOSECOND);
}

/** A key that a level in time keeps: its place among all the keys, and whether it goes over into the next one kept. */
export interface Kept {
  readonly at: number;
  readonly blends: boolean;
}

/**
 * The levels in time, from all the keys down to one. Each keeps half as many as the one before, or one more. Those that
 * are close together go first: always the key whose going leaves the shortest time between its neighbours. The first
 * stays, because nothing would serve its dates. So do two of which the one goes over into the other spot by spot.
 */
export function levelsInTime(keys: readonly KeyInTime[], end: ExactDate): Kept[][] {
  const levels = [keys.map(({ blends }, at): Kept => ({ at, blends }))];
  const stays = (at: number) => at === 0 || Boolean(keys[at]?.bySpot ?? keys[at - 1]?.bySpot);
  const fewest = Math.max(1, keys.filter((_, at) => stays(at)).length);
  for (let kept = [...(levels[0] as Kept[])]; kept.length > fewest; ) {
    const dateOf = (place: number) => keys[kept[place]?.at ?? -1]?.from ?? end;
    for (const half = Math.max(fewest, Math.ceil(kept.length / 2)); kept.length > half; ) {
      const times = kept.slice(1).map(({ at: own }, at) => {
        return stays(own) ? undefined : spanBetween(dateOf(at), dateOf(at + 2));
      });
      const shortest = times.reduce<number>((least, time, at) => {
        const best = times[least];
        return time && (!best || compareSpans(time, best) < 0) ? at : least;
      }, 0);
      const [before, gone] = [kept[shortest], kept[shortest + 1]] as [Kept, Kept];
      // One key goes over into another that lies further on only if all between them did so in their turn.
      kept.splice(shortest, 2, { at: before.at, blends: before.blends && gone.blends });
    }
    levels.push(kept);
    kept = [...kept];
  }
  return levels;
}
