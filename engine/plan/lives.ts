import { STAY_BYTES, STAYS_A_PAGE, STEPS_ACROSS } from '../../contract/lives.ts';
import type { PageName } from '../../contract/pages.ts';
import { FACES, type Face } from '../../contract/tiles.ts';
import type { AxesSeen, Plan, Spot, StaysPageSeen, StaysSeen, YearSeen } from './plan.ts';
import { Rows } from './rows.ts';

/*
 * What stands on the ground, in the numbers that a shader is given. The table of each page lies on the chip, as
 * `contract/lives.ts` lays it out. For every picture there is one row for each page that shows: it says where the page
 * lies in the picture, and how far the date has come in it. `kit/shaders/lives.wgsl` finds out the rest for each stay by
 * itself, so another date sends a few rows, and no table.
 */

/** How many bytes there are for the table of a page, on the chip. */
export const TABLE_BYTES = STAYS_A_PAGE * STAY_BYTES;

/** Where the tables that a plan names stand on the chip: the slot of each, or nothing where it is not there. */
export interface TablesHeld {
  stays(page: PageName): number | undefined;
}

/** How many words of 4 bytes such a row takes. */
const WORDS = 40;

/** Every tree has its leaves, they are green, and so is the grass. */
const AT_ITS_BEST: YearSeen = { leaves: 1, turned: 0, young: 0, withered: 0 };

/** The pages with what stands on the ground of one picture. */
export class StaysNumbers {
  readonly rows: Rows;
  /** Which row speaks of a page. */
  readonly #rowOf = new Map<PageName, number>();

  /** There is room for so many pages. */
  constructor(most: number) {
    this.rows = new Rows(most, WORDS);
  }

  /** Writes the pages of a plan in the place of those of the last one. */
  take({ stays, things }: Plan, held: TablesHeld): void {
    this.rows.count = 0;
    this.#rowOf.clear();
    for (const one of stays) {
      const ball = 1 + things.findIndex(({ thing }) => thing === one.of);
      for (const page of one.pages) {
        const slot = held.stays(page.page);
        if (slot !== undefined) this.#page(one, page, slot, ball);
      }
    }
  }

  /** Which row speaks of a page, or nothing where the picture shows nothing of it. */
  rowOf(page: PageName): number | undefined {
    return this.#rowOf.get(page);
  }

  #page(stays: StaysSeen, seen: StaysPageSeen, slot: number, ball: number): void {
    const { rows } = this;
    const [count, at] = [rows.count, rows.add()];
    if (at === undefined) return;
    const { page, many, tile, radius, comesOut, least, reached, now, sunk, standsFor = 0, near } = seen;
    this.#rowOf.set(page, count);
    const { right, up, middle } = FACES[tile.face] as Face;
    const across = 2 ** tile.level;
    /** The tangent of the angle between a place on the face and its middle. */
    const tangent = (place: number, steps: number) => {
      return Math.tan(((place + steps / STEPS_ACROSS) / across - 0.5) * (Math.PI / 2));
    };
    rows.axes(at, [seenBy(stays.axes, right), seenBy(stays.axes, up), seenBy(stays.axes, middle)]);
    rows.broken(at + 12, ...near.at, radius);
    rows.whole(at + 16, near.across, near.up);
    rows.broken(at + 18, tangent(tile.x, near.across), tangent(tile.y, near.up));
    rows.broken(at + 20, Math.PI / 2 / across / STEPS_ACROSS, stays.metre, comesOut, stays.shortest);
    rows.whole(at + 24, least, reached);
    rows.broken(at + 26, now);
    rows.whole(at + 27, slot * STAYS_A_PAGE, many, ball);
    rows.broken(at + 30, stays.risen, sunk);
    const { leaves, turned, young, withered } = stays.year ?? AT_ITS_BEST;
    rows.broken(at + 32, leaves, turned, young, withered);
    rows.broken(at + 36, standsFor);
    rows.whole(at + 37, seen.beside?.reached ?? -1);
    rows.broken(at + 38, seen.beside?.share ?? 0);
  }
}

/** A way that is told along the axes of a body, as the eye sees it. */
export function seenBy([x, y, z]: AxesSeen, way: Spot): Spot {
  const along = (axis: 0 | 1 | 2) => x[axis] * way[0] + y[axis] * way[1] + z[axis] * way[2];
  return [along(0), along(1), along(2)];
}
