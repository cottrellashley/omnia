import { SQUARES } from '../../contract/heights.ts';
import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import { FACES, type Face } from '../../contract/tiles.ts';
import type { Box } from './eye.ts';
import { seenBy } from './lives.ts';
import type { LandSeen, LandTile, Plan, RimSeen, Spot } from './plan.ts';
import { Rows } from './rows.ts';

/*
 * How the ground lies, in the numbers that a shader is given. The heights of each page lie on the chip. For every picture
 * there is one row for each tile of the net: it says where the tile lies in the picture, and where in which page its
 * heights are. `engine/stages/ground/land.wgsl` works out every corner of the net from there.
 */

/**
 * A picture has so many tiles of the net at most. With squares of 4 to 8 pixels that is enough for one of 2560 x 1600 from
 * any side. Where there would be more, the net is coarser.
 */
export const MOST_LANDS = 64;

/**
 * How far the ground has risen out of the picture from above, and how much what covers it counts by then: of all balls in a
 * picture, or of one. Both are 1 as well where no ground is close by, because then nothing is on its way.
 */
export function comeOutIn(
  { lands, stays }: Pick<Plan, 'lands' | 'stays'>,
  ball?: Id,
): Pick<LandSeen, 'risen' | 'covered'> {
  const isOn = (id: Id) => ball === undefined || id === ball;
  const [ground, standing] = [lands.filter(({ on }) => isOn(on)), stays.filter(({ of }) => isOn(of))];
  return {
    risen: Math.min(1, ...[...ground, ...standing].map(({ risen }) => risen)),
    covered: Math.min(1, ...ground.map(({ covered }) => covered)),
  };
}

/**
 * Whether some of what covers the ground in a picture may not be here yet, or has only just come. It lies on the pages of
 * what stands there. Until all of it is out, the look of the ball is laid under it, once there is a shader for that.
 */
export function isCoverLate({ lands, stays, needs }: Pick<Plan, 'lands' | 'stays' | 'needs'>): boolean {
  if (lands.length === 0) return false;
  if (needs.some((need) => 'stays' in need)) return true;
  return stays.some(({ pages }) => pages.some(({ sunk, gone = 0 }) => sunk > gone));
}

/**
 * Whether anything that stands on the ground in a picture is not out of it in full. As long as that is so, it asks how the
 * ground looks at its foot.
 */
export function isAnyRising({ lands, stays }: Pick<Plan, 'lands' | 'stays'>): boolean {
  return (
    comeOutIn({ lands, stays }).risen < 1 || stays.some(({ pages }) => pages.some(({ sunk }) => sunk > 0))
  );
}

/**
 * Whether anything of the balls in a picture shows through what covers their ground, or of one ball: while that comes out of
 * the picture from above, and where a picture that reaches so far to the right and up has the rim of a piece in it.
 */
export function showsThrough(
  plan: Pick<Plan, 'lands' | 'stays' | 'things'>,
  reach: Reach,
  ball?: Id,
): boolean {
  const { risen, covered } = comeOutIn(plan, ball);
  if (Math.min(risen, covered) < 1) return true;
  return plan.lands.some(({ on, rim }) => {
    const at = plan.things.find(({ thing }) => thing === on)?.at;
    return at !== undefined && (ball === undefined || on === ball) && isRimIn(rim, at, reach);
  });
}

/** Half of a picture, to the right and up, in widths. */
export type Reach = readonly [aside: number, up: number];

/**
 * Which part of the cover a picture shows that reaches so far, as a box in widths from its middle. The cover is drawn as if
 * all ground lay as high as that middle. High land is seen further up than that, so what covers it lies further down, past
 * the edge of the picture. `tall` is how far the lowest and the highest of what else asks for the cover under it lie over
 * the middle.
 */
export function coverShown(
  { lands, things }: Pick<Plan, 'lands' | 'things'>,
  [aside, up]: Reach,
  tall: readonly [low: number, high: number] = [0, 0],
): Box {
  const box = [-aside, -up, aside, up] as [number, number, number, number];
  for (const { on, between } of lands) {
    const ball = things.find(({ thing }) => thing === on);
    if (!ball) continue;
    const far = Math.hypot(...ball.at);
    const heights = [...between.map((high) => ball.radius + high - far), ...tall];
    for (const axis of [0, 1] as const) {
      const half = [aside, up][axis] as number;
      // The way straight up leans by so much in the middle of the picture, and by a little more or less at its edges.
      const [leans, round] = [-ball.at[axis] / far, half / ball.radius];
      const moves = heights.flatMap((high) => [high * (leans - round), high * (leans + round)]);
      box[axis] = Math.min(box[axis], -half - Math.max(...moves));
      box[axis + 2] = Math.max(box[axis + 2] as number, half - Math.min(...moves));
    }
  }
  return box;
}

/** A ground is round, and a picture has four corners. So where none of those lies past its rim, nothing between them does. */
function isRimIn({ middle, begins }: RimSeen, ball: Spot, [aside, up]: Reach): boolean {
  return [-aside, aside].some((x) => {
    return [-up, up].some((y) => {
      const place = onLevelGround([x, y], ball);
      return !place || Math.hypot(...place.map((part, axis) => part - (middle[axis] ?? 0))) > begins;
    });
  });
}

/**
 * What a picture without depth shows at a place of it, if all of the ground lay as high as in its middle. Past the edge of
 * the ball there is nothing. `on_level_ground` in the kit finds the same.
 */
function onLevelGround([x, y]: Reach, [right, up, toward]: Spot): Spot | undefined {
  const aside = x * x + y * y - 2 * (x * right + y * up);
  const over = toward * toward - aside;
  return over < 0 ? undefined : [x, y, -aside / (Math.sqrt(over) - toward)];
}

/**
 * The pieces of ground of a picture for the chip: how many there are, and then each of them. `cover.wgsl` in the Ground
 * stage reads there how much the cover of each counts, and where it goes over into its ball.
 */
export class RimNumbers {
  readonly rows = new Rows(1 + MOST_LANDS, 12);

  /** `isLate` is for a cover that has the look of its ball laid under all of it. */
  take({ lands, things }: Pick<Plan, 'lands' | 'things'>, isLate = false): void {
    const { rows } = this;
    rows.count = 0;
    const first = rows.add() ?? 0;
    for (const { on, covered, rim } of lands) {
      const ball = things.find(({ thing }) => thing === on)?.at;
      const at = rows.add();
      if (!ball || at === undefined) continue;
      rows.broken(at, ...rim.middle, rim.begins, ...ball, rim.ends, covered, isLate ? 1 : 0);
    }
    rows.whole(first, rows.count - 1);
  }
}

/** Where the heights that a plan names stand on the chip: the slot of each, or nothing where they are not there. */
export interface HeightsOnChip {
  heights(page: PageName): number | undefined;
}

/** What else a row of a tile says of it. */
interface OnChip {
  readonly slot: number;
  /** The number of its ball in the plan. */
  readonly ball: number;
  /** How high the middle of the picture lies over the height that its page counts from. */
  readonly flat: number;
  readonly isLate: boolean;
}

/** How many words of 4 bytes such a row takes. */
const WORDS = 32;

/** Stands for a tile that is flat. */
const NO_SLOT = 0xffffffff;

/** The tiles of the net of one picture. */
export class LandNumbers {
  readonly rows = new Rows(MOST_LANDS, WORDS);

  /**
   * Writes the tiles of a plan in the place of those of the last one. `isLate` is for a cover that has the look of its ball
   * laid under all of it.
   */
  take({ lands, things }: Pick<Plan, 'lands' | 'things'>, held: HeightsOnChip, isLate = false): void {
    this.rows.count = 0;
    for (const land of lands) {
      const ball = 1 + things.findIndex(({ thing }) => thing === land.on);
      const at = things[ball - 1]?.at;
      if (!at) continue;
      // The picture of what covers the ground is drawn as if all of it lay as high as the middle of the picture.
      const middle = Math.hypot(...at);
      for (const tile of land.tiles) {
        const slot = tile.heights ? held.heights(tile.heights.page) : NO_SLOT;
        if (slot !== undefined) this.#tile(land, tile, { slot, ball, flat: middle - tile.radius, isLate });
      }
    }
  }

  #tile(
    { axes, covered, rim }: LandSeen,
    { tile, heights, radius, near }: LandTile,
    { slot, ball, flat, isLate }: OnChip,
  ): void {
    const { rows } = this;
    const at = rows.add();
    if (at === undefined) return;
    const { right, up, middle } = FACES[tile.face] as Face;
    const across = 2 ** tile.level;
    const over = heights?.over ?? tile;
    // How many squares of the page one square of the net is across, and where the tile begins in the page.
    const share = 2 ** (over.level - tile.level);
    const first = [tile.x * share - over.x, tile.y * share - over.y].map((place) => place * SQUARES);
    /** The tangent of the angle between a place on the face and its middle. */
    const tangent = (place: number, squares: number) => {
      return Math.tan(((place + squares / SQUARES) / across - 0.5) * (Math.PI / 2));
    };
    rows.axes(at, [seenBy(axes, right), seenBy(axes, up), seenBy(axes, middle)]);
    rows.broken(at + 3, covered);
    rows.broken(at + 7, rim.ends);
    rows.broken(at + 11, isLate ? 1 : 0);
    rows.broken(at + 12, ...near.at, radius);
    rows.broken(at + 16, near.across, near.up, tangent(tile.x, near.across), tangent(tile.y, near.up));
    rows.broken(at + 20, Math.PI / 2 / across / SQUARES, heights?.step ?? 0, flat, share, ...first);
    rows.whole(at + 26, slot, ball);
    rows.broken(at + 28, ...rim.middle, rim.begins);
  }
}
