import { dot } from '../../../../contract/directions.ts';
import type { Direction } from '../../../../contract/tiles.ts';
import type { TypicalTowns } from '../../../../contract/towns.ts';
import type { TownsHere } from './near.ts';
import { laidOut, type TownLaid } from './plan.ts';
import { type Days, furthestIn, groundOf, reachOn, type TownHere, townOf, whenWithin } from './town.ts';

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
  /** Whether a way lies in one of the towns on that day. The villages between the fields do not count for this. */
  readonly isInTown: (way: Direction) => boolean;
  /**
   * On which day the ground at a way goes from one of the towns to another, by its place among them. It is told for the days
   * that this is about: the ground never was its own if that day comes before them, and no such day ever comes to most
   * ground. Where two towns reach, the ground belongs to the one that came there first, for all time. But a village between
   * the fields gives way, place by place, as a town comes there, and has the ground again once the town is gone. Two of
   * those villages never meet.
   */
  readonly goesOn: (town: number, way: Direction) => number;
  /** Whether a way belongs to one of the towns on that day, by its place among them. */
  readonly isOf: (town: number, way: Direction) => boolean;
}

/** So many towns and villages are kept with their streets, because one page after another asks for the same ones. */
const KEPT = 96;
const LAID = new WeakMap<TypicalTowns, Map<string, TownLaid>>();

/**
 * The day on which the ground is told for all of some days. It is the one in their middle. Where a town came to its end before
 * that, it is the last one on which that town still stood. So a town has its streets for as long as it has houses, and they
 * outlast the houses by some years. The villages between the fields do not count for this. Where one of them ends, another
 * one mostly stands in its place from that day on.
 */
function dayToTell(towns: readonly TownHere[], { from, to }: Days): number {
  const middle = (from + to) / 2;
  const last = towns.flatMap(({ grew, isVillage }) => {
    if (isVillage || reachOn({ grew }, middle) > 0) return [];
    if (furthestIn({ grew }, { from, to: middle }) === 0) return [];
    const [day] = grew.findLast(([day, reach]) => day <= middle && reach > 0) ?? [from];
    return [Math.max(from, day)];
  });
  return Math.min(middle, ...last);
}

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
  const day = dayToTell(here, { from, to });
  const reaches = all.map(({ town }) => reachOn(town.of, day));
  /** When a town is at a way, in order. */
  const isAt = ({ town }: TownLaid, way: Direction): readonly Days[] => {
    if (dot(way, town.wayOf(MIDDLE)) <= 0) return [];
    return whenWithin(town.of, town.needs(town.offsetOf(way)));
  };
  /** The day on which a town first came to a way. */
  const cameTo = (town: TownLaid, way: Direction) => isAt(town, way)[0]?.from ?? Number.POSITIVE_INFINITY;
  const goesOn = (nth: number, way: Direction) => {
    const own = all[nth] as TownLaid;
    const { isVillage } = own.town.of;
    let came: number | undefined;
    let goes = Number.POSITIVE_INFINITY;
    for (const [at, other] of all.entries()) {
      if (at === nth || other.town.of.isVillage) continue;
      if (isVillage) {
        const next = isAt(other, way).find(({ to: left }) => left > from);
        goes = Math.min(goes, next?.from ?? goes);
        continue;
      }
      came ??= cameTo(own, way);
      const others = cameTo(other, way);
      if (at < nth ? others <= came : others < came) return Number.NEGATIVE_INFINITY;
    }
    return goes;
  };
  // Nobody asks how far it is to a town from so far outside of it. That saves most of the work where many villages lie.
  const near = all.map(({ town }, at) => {
    const [reach, middle] = [reaches[at] as number, town.wayOf(MIDDLE)];
    const far = Math.min(1, (reach + BESIDE) / radius);
    return { town, reach, middle, least: reach > 0 ? 1 - (far * far) / 2 : Number.POSITIVE_INFINITY };
  });
  const towns = near.filter(({ town }) => !town.of.isVillage);
  const insideOf = (among: typeof near, way: Direction) => {
    let most = Number.NEGATIVE_INFINITY;
    for (const { town, reach, middle, least } of among) {
      if (dot(way, middle) < least) continue;
      most = Math.max(most, reach - town.needs(town.offsetOf(way)));
    }
    return most;
  };
  const names = near.map(({ town }) => groundOf(rules, town.of));
  const grounds = [...new Set(names)].map((name) => {
    const own = near.filter((_, at) => names[at] === name);
    return { name, inside: (way: Direction) => insideOf(own, way) };
  });
  return {
    rules,
    from,
    to,
    day,
    all,
    grounds,
    inside: (way) => insideOf(near, way),
    isInTown: (way) => insideOf(towns, way) > 0,
    goesOn,
    isOf: (town, way) => goesOn(town, way) > day,
  };
}

const MIDDLE = [0, 0] as const;
/** In metres. Nothing that is told of the ground has places further from each other than this. */
const BESIDE = 1_000;
