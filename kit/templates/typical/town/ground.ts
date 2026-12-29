import { dot } from '../../../../contract/directions.ts';
import type { Direction } from '../../../../contract/tiles.ts';
import type { TypicalTowns } from '../../../../contract/towns.ts';
import type { TownsHere } from './near.ts';
import { laidOut, type TownLaid } from './plan.ts';
import { groundOf, reachOn, townOf, whenWithin } from './town.ts';

/*
 * The towns that lie on a piece of made ground, each with its streets.
 */

export interface TownsOnGround extends Pick<TownsHere, 'from' | 'to'> {
  readonly rules: TypicalTowns;
  /** The day on which all is told that has no dates of its own, such as the streets. */
  readonly day: number;
  readonly all: readonly TownLaid[];
  /** The kinds of ground that lie under them, by name, each with how far inside of its own towns a way comes through. */
  readonly grounds: readonly { readonly name: string; readonly inside: TownsOnGround['inside'] }[];
  /**
   * How far inside of the towns a way from the middle of the globe comes through the ground on that day, in metres. It is
   * less than 0 outside of all of them.
   */
  readonly inside: (way: Direction) => number;
  /**
   * Whether a way belongs to one of the towns, by its place among them. Where two of them reach, the ground belongs to the
   * one that came there first, for all time. So a village that a city grows round stays as it is.
   */
  readonly isOf: (town: number, way: Direction) => boolean;
}

/** So many towns are kept with their streets, because one page after another asks for the same ones. */
const KEPT = 24;
const LAID = new WeakMap<TypicalTowns, Map<string, TownLaid>>();

export function townsOnGround(
  rules: TypicalTowns,
  { from, to, all: here }: TownsHere,
  radius: number,
): TownsOnGround {
  const kept = LAID.get(rules) ?? new Map<string, TownLaid>();
  LAID.set(rules, kept);
  const all = here.map((of) => {
    const word = `${radius} ${JSON.stringify(of)}`;
    const laid = kept.get(word) ?? laidOut(townOf(of, radius), rules.plans);
    // Whichever was asked for last comes last, and the first one goes.
    kept.delete(word);
    kept.set(word, laid);
    if (kept.size > KEPT) kept.delete(kept.keys().next().value as string);
    return laid;
  });
  const day = (from + to) / 2;
  const reaches = all.map(({ town }) => reachOn(town.of, day));
  /** The day on which a town first came to a way. */
  const cameTo = ({ town }: TownLaid, way: Direction) => {
    if (dot(way, town.wayOf(MIDDLE)) <= 0) return Number.POSITIVE_INFINITY;
    return whenWithin(town.of, town.needs(town.offsetOf(way)))[0]?.from ?? Number.POSITIVE_INFINITY;
  };
  const insideOf = (towns: readonly number[], way: Direction) => {
    let most = Number.NEGATIVE_INFINITY;
    for (const at of towns) {
      const [{ town }, reach] = [all[at] as TownLaid, reaches[at] as number];
      // On the far side of a globe its sheet has no place for anything.
      if (reach <= 0 || dot(way, town.wayOf(MIDDLE)) <= 0) continue;
      most = Math.max(most, reach - town.needs(town.offsetOf(way)));
    }
    return most;
  };
  const names = all.map(({ town }) => groundOf(rules, town.of));
  const grounds = [...new Set(names)].map((name) => {
    const own = names.flatMap((other, at) => (other === name ? [at] : []));
    return { name, inside: (way: Direction) => insideOf(own, way) };
  });
  return {
    rules,
    from,
    to,
    day,
    all,
    grounds,
    inside: (way) =>
      grounds.reduce((most, { inside }) => Math.max(most, inside(way)), Number.NEGATIVE_INFINITY),
    isOf(town, way) {
      if (all.length === 1) return true;
      const came = cameTo(all[town] as TownLaid, way);
      return all.every((other, at) => {
        if (at === town) return true;
        const others = cameTo(other, way);
        return at < town ? came < others : came <= others;
      });
    },
  };
}

const MIDDLE = [0, 0] as const;
