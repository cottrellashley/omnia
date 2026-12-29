import { PNG } from 'pngjs';
import { expect } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { compassAt, type Offset, pairOf, wayTo } from '../../contract/plane.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { groundsOn } from '../../cook/ground/lying.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { type Cooked, coarser, cooked } from '../cook/cooked.ts';
import { type Laid, laidIn } from '../cook/laid.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { seenFromAbove } from './straight.ts';

/*
 * The town of tiny world one in pictures that look straight down on it, so that a pixel is a place on its ground. Two
 * pictures are laid over each other that differ in one thing alone, and then all that differs in them comes from that.
 */

export const WINDOW = { width: 400, height: 300 };
/** So many metres the short side shows. */
export const WIDTH = 90;
/** The eye leans back as far as it does in a picture of a quarter of that. */
const LEANS = { from: WIDTH / 2, to: WIDTH / 4 };

/** The colours of a picture, four bytes for each pixel, row by row from the top. */
export type Picture = Uint8Array;

export class TownFromAbove {
  readonly whole: Cooked;
  readonly laid: Laid;
  readonly #drawn: DrawnWorld;

  constructor(whole: Cooked, drawn: DrawnWorld) {
    this.whole = whole;
    this.laid = laidIn(whole.block)[0] as Laid;
    this.#drawn = drawn;
  }

  /** The town as its recipes have it, or with something changed in them. */
  static async open(
    browser: PinnedBrowser,
    changed: (world: World) => World = (world) => world,
  ): Promise<TownFromAbove> {
    const whole = await cooked(changed(seenFromAbove(townToDraw(), WIDTH, LEANS)));
    return new TownFromAbove(whole, await openDrawing(browser, whole, WINDOW));
  }

  /**
   * The plan of a picture that looks straight down on a place of the town, wherever its plate has carried that by then. In
   * a picture that is so narrow that the eye leans, `up` says how high over the ground the middle of the picture lies.
   */
  planAt(place: Offset, date: ExactDate, width = WIDTH, up = 0): Plan {
    return this.#drawn.planOf(this.viewAt(place, date, width, up));
  }

  /** The view of that picture, as far as it is not the first view of its world. */
  viewAt(place: Offset, date: ExactDate, width = WIDTH, up = 0): Pick<View, 'angles' | 'width' | 'date'> {
    const { block, ground, middle, radius } = this.laid;
    const { parent, place: town } = block.thing(ground.of);
    const plate = town && 'ground' in town ? town.plate : undefined;
    const atRest = side(pairOf(wayTo(compassAt(middle), place, radius)));
    const seen = inDegrees(carried(this.whole.world, parent as Id, atRest, plate, date));
    return { angles: { stars: [0, 0], ground: seen, height: this.heightAt(place) + up }, width, date };
  }

  /** How high the ground of the town lies at a place, in metres over its ball. */
  heightAt(place: Offset): number {
    const { block, ground } = this.laid;
    const { parent } = block.thing(ground.of);
    const lying = groundsOn(block, parent as Id).find((lying) => lying.ground === ground);
    return lying?.heightAt(place) ?? 0;
  }

  /** A day of some year, by the hour that has the lamp highest over the town. */
  noonOf(day: number, place: Offset): ExactDate {
    const dates = Array.from({ length: 24 }, (_, hour) => ({ day, nanoseconds: hour * 3.6e12 }));
    const shadowAt = (date: ExactDate) => shadowOf(this.planAt(place, date));
    return dates.reduce((best, date) => (shadowAt(date) < shadowAt(best) ? date : best));
  }

  /** The same day by the hour that has the lamp furthest below the town. */
  midnightOf(day: number, place: Offset): ExactDate {
    const dates = Array.from({ length: 24 }, (_, hour) => ({ day, nanoseconds: hour * 3.6e12 }));
    const riseAt = (date: ExactDate) => riseOf(this.planAt(place, date));
    return dates.reduce((best, date) => (riseAt(date) < riseAt(best) ? date : best));
  }

  shot(): Promise<Buffer> {
    return this.#drawn.page.screenshot();
  }

  async pictureOf(plan: Plan): Promise<Picture> {
    await this.#drawn.draw(plan);
    expect(this.#drawn.faults).toEqual([]);
    return PNG.sync.read(await this.#drawn.page.screenshot()).data;
  }
}

/** Tiny world one with little of all that lies round its town, so that it is quick to cook. */
export function townToDraw(): World {
  return coarser(tinyWorld('one'), 16);
}

/** How long the shadow of something is that is 1 m high. By night it goes on without an end. */
export function shadowOf({ lamps }: Plan): number {
  const [x, y, z] = lamps[0]?.at ?? [0, 0, 0];
  return z > 0 ? Math.hypot(x, y) / z : Number.POSITIVE_INFINITY;
}

/** How high the lamp stands over the middle of a picture that looks straight down, as the sine of its height. */
export function riseOf({ lamps }: Plan): number {
  const at = lamps[0]?.at ?? [0, 0, -1];
  return at[2] / Math.hypot(...at);
}

/** Every pixel by where it lies on the ground, in a picture that looks at this place. */
export function placesIn([east, north]: Offset): Offset[] {
  const { width, height } = WINDOW;
  return Array.from({ length: width * height }, (_, pixel): Offset => {
    const [x, y] = [(pixel % width) + 0.5 - width / 2, height / 2 - Math.floor(pixel / width) - 0.5];
    return [east + (x / height) * WIDTH, north + (y / height) * WIDTH];
  });
}

/** The pixels that differ from one picture to the other, by where they lie on the ground. */
export function changed(one: Picture, other: Picture, middle: Offset): Offset[] {
  return placesIn(middle).filter((_, pixel) => {
    return [0, 1, 2].some((part) => {
      return Math.abs((one[4 * pixel + part] as number) - (other[4 * pixel + part] as number)) > 12;
    });
  });
}

/** So many pixels of a picture cover so many square metres of the ground. */
export function pixelsOn(area: number): number {
  return area * (WINDOW.height / WIDTH) ** 2;
}

/** The colour of a place on the ground in a picture that looks at another. */
export function colourAt(picture: Picture, [east, north]: Offset, middle: Offset): readonly number[] {
  const { width, height } = WINDOW;
  const x = Math.floor(width / 2 + ((east - middle[0]) / WIDTH) * height);
  const y = Math.floor(height / 2 - ((north - middle[1]) / WIDTH) * height);
  const at = 4 * (y * width + x);
  return [picture[at] as number, picture[at + 1] as number, picture[at + 2] as number];
}

/**
 * The colours of a square round the middle of a picture, in so many cells to each side. It is as wide as this share of the
 * height of the picture.
 */
export function cellsOf(picture: Picture, share: number, cells: number): readonly (readonly number[])[] {
  const { width, height } = WINDOW;
  const side = (share * height) / cells;
  return Array.from({ length: cells ** 2 }, (_, cell) => {
    const from = [
      width / 2 + ((cell % cells) - cells / 2) * side,
      height / 2 + (Math.floor(cell / cells) - cells / 2) * side,
    ];
    const [left, top] = from.map(Math.round) as [number, number];
    const across = Math.round(side);
    const sum = [0, 0, 0];
    for (let pixel = 0; pixel < across ** 2; pixel += 1) {
      const at = 4 * ((top + Math.floor(pixel / across)) * width + left + (pixel % across));
      for (const part of sum.keys()) sum[part] = (sum[part] as number) + (picture[at + part] as number);
    }
    return sum.map((all) => all / across ** 2);
  });
}
