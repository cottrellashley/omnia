import { areaOf, middleOf } from './cells.ts';
import { between, draw, heldIn, lasting, numberOf, yearBy } from './draws.ts';
import type { Building, Fire, Point, Region, Town } from './facts.ts';
import type { Habits } from './habits.ts';
import type { Happenings } from './happenings.ts';
import type { Dates } from './made-ground.ts';
import { type Blocks, blockMade } from './streets.ts';

/*
 * Since when each building of today stands.
 *
 * Where nobody has given its year, its height tells the most. A house of six floors comes from the years in which people
 * built houses of six floors, and cities were built in waves. So a year is drawn from those in which buildings of that
 * height were put up that still stand. Where there was no town yet, the building is the first on its plot.
 *
 * Neighbours that are alike were put up in one go. Of 466 pairs of them in New York whose years are known, 7 in 10 have
 * the same year, and of any two buildings there 1 in 40. So such a row shares one year: the known one, if there is any.
 */

/** What the map of today holds was begun so many years before it. */
const DONE = 6;
/** Two buildings are alike if they lie so near, their heights differ by no more, and their ground by no larger share. */
const ALIKE = { near: 30, height: 0.6, ground: 0.12 };

export class Years {
  readonly #region: Region;
  readonly #habits: Habits;
  readonly #dates: Dates;
  readonly #blocks: Blocks;
  readonly #happenings: Happenings;
  readonly #middles: Middles;

  constructor(region: Region, habits: Habits, dates: Dates, blocks: Blocks, happenings: Happenings) {
    this.#region = region;
    this.#habits = habits;
    this.#dates = dates;
    this.#blocks = blocks;
    this.#happenings = happenings;
    this.#middles = new Middles(region.towns, habits.centre);
  }

  /**
   * The years of some buildings of today. What a building gets depends on nothing but its neighbours, so it is the same
   * whatever else is asked for.
   */
  of(buildings: readonly Building[]): number[] {
    const all = buildings.map((building) => {
      const { id, ring, height } = building;
      return { building, own: numberOf(id), place: middleOf(ring), ground: areaOf(ring), height };
    });
    const cellOf = ([x, y]: Point, right = 0, up = 0) =>
      `${Math.floor(x / ALIKE.near) + right},${Math.floor(y / ALIKE.near) + up}`;
    const inCells = Map.groupBy(all, ({ place }) => cellOf(place));
    return all.map((one) => {
      if (one.building.built) return this.#yearOf(one);
      let first = one;
      for (const right of [-1, 0, 1]) {
        for (const up of [-1, 0, 1]) {
          for (const other of inCells.get(cellOf(one.place, right, up)) ?? []) {
            if (isBefore(other, first) && areAlike(one, other)) first = other;
          }
        }
      }
      return Math.max(this.#yearOf(first), this.#firstAt(one.place));
    });
  }

  /** The year in which one building was put up, or one drawn from those in which that may have been. */
  #yearOf({ building: { height, built }, own, place }: Neighbour): number {
    if (built) return between(built, draw(own, 1));
    const { today } = this.#region;
    const { stands, wait, edgeWaits: edge } = this.#habits;
    const first = this.#firstAt(place);
    const longer = edge + (1 - edge) * this.#middles.at(place);
    const firstHouse =
      first + Math.min(lasting(heldIn(wait, first) * longer, draw(own, 2)), (today - first) / 2);
    const known = stands.find(({ upTo: most }) => height <= most) ?? stands.at(-1);
    return Math.max(firstHouse, known ? Math.min(yearBy(known.built, draw(own, 1)), today - 1) : 0);
  }

  /** The first year in which something can have been built at a place that still stands. */
  #firstAt(place: Point): number {
    const [x, y] = place;
    const reached = Math.max(this.#dates.settledAt(x, y), blockMade(this.#blocks, x, y));
    const after = this.#happenings.firesAt(place).reduce(afterFire, reached);
    const until = this.#happenings.clearingAt(place)?.until ?? 0;
    return Math.min(Math.max(after, until, this.#habits.oldest), this.#region.today - DONE);
  }
}

/** A building of today with what tells whether another one is like it. */
interface Neighbour {
  readonly building: Building;
  readonly own: number;
  readonly place: Point;
  readonly ground: number;
  readonly height: number;
}

function areAlike(one: Neighbour, other: Neighbour): boolean {
  const [east, north] = [one.place[0] - other.place[0], one.place[1] - other.place[1]];
  return (
    east * east + north * north < ALIKE.near ** 2 &&
    Math.abs(one.height - other.height) <= ALIKE.height &&
    Math.abs(one.ground - other.ground) <= ALIKE.ground * Math.max(one.ground, other.ground)
  );
}

/** Which of two buildings gives a row its year: one whose year is known, and else the one that the draw falls on. */
function isBefore(one: Neighbour, other: Neighbour): boolean {
  if (!one.building.built !== !other.building.built) return one.building.built !== undefined;
  return one.own < other.own;
}

/** Nothing that stands today is known to have come through a fire. If it had, somebody would have told. */
function afterFire(first: number, { at, again }: Fire): number {
  return first < at ? at + again[0] : first;
}

/** By how much a place lies in the middle of a town, and not at its edge: a number from 0 to 1. */
export class Middles {
  readonly #towns: readonly { readonly at: Point; readonly pull: number; readonly reach: number }[];

  constructor(towns: readonly Town[], centre: number) {
    this.#towns = towns.map(({ at, pull }) => ({ at, pull, reach: centre * pull }));
  }

  at([x, y]: Point): number {
    let most = 0;
    for (const { at, pull, reach } of this.#towns) {
      const [u, v] = [(x - at[0]) / reach, (y - at[1]) / reach];
      most = Math.max(most, pull / (1 + u * u + v * v));
    }
    return most;
  }
}
