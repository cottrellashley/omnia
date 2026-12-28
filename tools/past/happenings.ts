import type { Cells } from './cells.ts';
import type { Clearing, Fire, Point, Region } from './facts.ts';

/** The fires and the clearings of a region, by the cells that they reached. */
export class Happenings {
  readonly #cells: Cells;
  readonly #fires: readonly { readonly fire: Fire; readonly burnt: ReadonlySet<number> }[];
  readonly #clearings: readonly { readonly clearing: Clearing; readonly inside: ReadonlySet<number> }[];

  constructor(region: Region, cells: Cells) {
    this.#cells = cells;
    this.#fires = region.fires
      .map((fire) => ({ fire, burnt: cells.setIn(fire) }))
      .sort((a, b) => a.fire.at - b.fire.at);
    this.#clearings = region.clearings.map((clearing) => ({ clearing, inside: cells.setIn(clearing) }));
  }

  /** The fires that came to a place, the first of them first. */
  firesAt(place: Point): readonly Fire[] {
    const cell = this.#cells.at(...place);
    return this.#fires.filter(({ burnt }) => burnt.has(cell)).map(({ fire }) => fire);
  }

  clearingAt(place: Point): Clearing | undefined {
    const cell = this.#cells.at(...place);
    return this.#clearings.findLast(({ inside }) => inside.has(cell))?.clearing;
  }
}
