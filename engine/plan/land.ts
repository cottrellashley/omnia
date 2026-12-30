import { SQUARES } from '../../contract/heights.ts';
import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import { FACES, type Face } from '../../contract/tiles.ts';
import type { Box, CoverSeen, Sight } from './eye.ts';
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
 * The globe and its separate ground are rasterised differently. At equal depth their rounding
 * errors can put alternating stripes of the globe in front of a flat street. Recess the globe
 * by one hundred-thousandth of the view width only where the ground has no recess of its own.
 * Lighting must undo the same offset. No physical height, shadow caster or pick is moved.
 */
export function depthBelow({ lands }: Pick<Plan, 'lands'>, ball: Id): number {
  let under = 0;
  let hasLand = false;
  for (const land of lands) {
    if (land.on !== ball) continue;
    hasLand = true;
    under = Math.max(under, land.under);
  }
  return hasLand && under === 0 ? 1e-5 : under;
}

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

/** How far what covers the ground in a picture still has the colours of its ball, or that on one ball alone. */
export function tonedIn({ lands }: Pick<Plan, 'lands'>, ball?: Id): number {
  return Math.max(0, ...lands.map(({ on, toned = 0 }) => (ball === undefined || on === ball ? toned : 0)));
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
 * the picture from above, and where a picture that holds so much has the rim of a piece in it.
 */
export function showsThrough(plan: Pick<Plan, 'lands' | 'stays' | 'things'>, holds: Box, ball?: Id): boolean {
  const { risen, covered } = comeOutIn(plan, ball);
  if (Math.min(risen, covered) < 1) return true;
  return plan.lands.some(({ on, rim }) => {
    const at = plan.things.find(({ thing }) => thing === on)?.at;
    return at !== undefined && (ball === undefined || on === ball) && isRimIn(rim, at, holds);
  });
}

/** Half of a picture, to the right and up, in widths. */
export type Reach = readonly [aside: number, up: number];

/** The box of all that a picture shows which reaches so far. */
export function boxOf([aside, up]: Reach): Box {
  return [-aside, -up, aside, up];
}

/**
 * Where all that a picture shows of ground between such heights has its place on level ground that is as high as the middle
 * of the picture. High ground is seen further up than its place there, so that lies further down, and may lie past the edge.
 * The heights are counted from that middle, and `ball` is where the middle of the ball lies.
 */
export function levelUnder(ball: Spot, reach: Reach, heights: readonly number[]): Box {
  const far = Math.hypot(...ball);
  const along = (axis: 0 | 1): readonly [from: number, to: number] => {
    // The way straight up leans by so much in the middle of the picture, and by a little more or less at its edges.
    const [leans, round] = [-ball[axis] / far, reach[axis] / far];
    const moves = heights.flatMap((high) => [high * (leans - round), high * (leans + round)]);
    return [-reach[axis] - Math.max(...moves), reach[axis] - Math.min(...moves)];
  };
  const [[left, right], [bottom, top]] = [along(0), along(1)];
  return [left, bottom, right, top];
}

/** The box round some others. */
export function boxRoundAll(boxes: readonly Box[]): Box {
  const least = (axis: 0 | 1) => Math.min(...boxes.map((box) => box[axis]));
  const most = (axis: 2 | 3) => Math.max(...boxes.map((box) => box[axis]));
  return [least(0), least(1), most(2), most(3)];
}

/**
 * Which part of the cover a picture shows that reaches so far, as a box in widths from its middle. The cover is drawn as if
 * all ground were level, and as high as that middle. `tall` is how far the lowest and the highest of what else asks for the
 * cover under it lie over the middle.
 */
export function coverShown(
  { lands, things }: Pick<Plan, 'lands' | 'things'>,
  reach: Reach,
  tall?: readonly [low: number, high: number],
): Box {
  const boxes = lands.flatMap(({ on, shown }): Box[] => {
    const ball = tall && things.find(({ thing }) => thing === on);
    return ball ? [shown, levelUnder(ball.at, reach, tall)] : [shown];
  });
  return boxes.length > 0 ? boxRoundAll(boxes) : boxOf(reach);
}

/**
 * How the pictures of the cover lie, so that they hold all that a picture shows of its ground. They reach so many times as
 * far as the picture, and for as long as that is enough they lie in the same place. Then they go up or down with the ground,
 * by whole pixels, and no further than they have to. Only where even that does not do, they are coarser up and down. Whoever
 * reads them looks so many pixels beside its own place.
 */
export function coverOver(
  plan: Pick<Plan, 'lands' | 'things'>,
  { reach, pixels }: Pick<Sight, 'reach' | 'pixels'>,
  { reaches, beside }: { readonly reaches: number; readonly beside: number },
): CoverSeen {
  const short = Math.min(...pixels);
  const [, bottom, , top] = coverShown(plan, reach);
  const [room, half] = [reach[1] * reaches - beside / short, (top - bottom) / 2];
  const up = half > room ? (top + bottom) / 2 : Math.min(Math.max(0, top - room), bottom + room);
  return { up: Math.round(up * short) / short, fine: Math.min(1, room / half) };
}

/** What the pictures of the cover hold of that level ground, if they reach so many times as far as the picture. */
export function heldByCover(
  { reach: [aside, up], cover }: Pick<Sight, 'reach' | 'cover'>,
  reaches: number,
): Box {
  const { up: middle, fine } = cover ?? { up: 0, fine: 1 };
  const [wide, high] = [aside * reaches, (up * reaches) / fine];
  return [-wide, middle - high, wide, middle + high];
}

/** A ground is round, and a picture has four corners. So where none of those lies past its rim, nothing between them does. */
function isRimIn({ middle, begins }: RimSeen, ball: Spot, [left, bottom, right, top]: Box): boolean {
  return [left, right].some((x) => {
    return [bottom, top].some((y) => {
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
  take(
    { lands, things, globes = [] }: Pick<Plan, 'lands' | 'things'> & Partial<Pick<Plan, 'globes'>>,
    isLate = false,
  ): void {
    const { rows } = this;
    rows.count = 0;
    const first = rows.add() ?? 0;
    for (const { of, on, risen, covered, toned = 0, rim } of lands) {
      const ball = things.find(({ thing }) => thing === on)?.at;
      const at = rows.add();
      if (!ball || at === undefined) continue;
      // A separate survey can disagree with the aerial shore. Generated
      // ground has the identity and shore of the globe itself.
      const survey = of !== on && globes.some((globe) => globe.of === on && globe.picture);
      rows.broken(
        at,
        ...rim.middle,
        rim.begins,
        ...ball,
        rim.ends,
        covered,
        isLate ? 1 : 0,
        toned,
        survey ? risen : 0,
      );
    }
    rows.whole(first, rows.count - 1);
  }
}

// A standalone drawer can start at any date. Never depend on having
// previously displayed the other survey in order to populate its slot.
export function* heightPages(lands: readonly LandSeen[]): Generator<PageName> {
  for (const { tiles } of lands)
    for (const { heights } of tiles) {
      if (!heights) continue;
      yield heights.page;
      if (heights.beside) yield heights.beside.page;
    }
}

/** Where the heights that a plan names stand on the chip: the slot of each, or nothing where they are not there. */
export interface HeightsOnChip {
  heights(page: PageName): number | undefined;
}

/** What else a row of a tile says of it. */
interface OnChip {
  readonly slot: number;
  readonly beside: number;
  /** The number of its ball in the plan. */
  readonly ball: number;
  /** How high the middle of the picture lies over the height that its page counts from. */
  readonly flat: number;
  readonly isLate: boolean;
}

/** How many words of 4 bytes such a row takes. */
const WORDS = 40;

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
    // One link per survey, regardless of how many tiles it covers. The
    // generated mesh must leave room for the survey on its own globe only.
    const surveys = new Map<number, number>();
    for (const land of lands) {
      const ball = 1 + things.findIndex(({ thing }) => thing === land.on);
      const at = things[ball - 1]?.at;
      if (!at) continue;
      // The picture of what covers the ground is drawn as if all of it lay as high as the middle of the picture.
      const middle = Math.hypot(...at);
      const start = this.rows.count;
      const prior = surveys.get(ball) ?? 0;
      for (const tile of land.tiles) {
        const slot = tile.heights ? held.heights(tile.heights.page) : NO_SLOT;
        const beside = tile.heights?.beside ? held.heights(tile.heights.beside.page) : NO_SLOT;
        if (slot !== undefined && beside !== undefined) {
          const index = this.rows.count;
          this.#tile(land, tile, { slot, beside, ball, flat: middle - tile.radius, isLate });
          if (prior && this.rows.count > index) {
            this.rows.whole(index * WORDS + 37, prior, land.of === land.on ? 1 : 0);
          }
        }
      }
      if (land.of !== land.on && this.rows.count > start) surveys.set(ball, start + 1);
    }
  }

  #tile(
    { axes, covered, rim }: LandSeen,
    { tile, heights, radius, near }: LandTile,
    { slot, beside, ball, flat, isLate }: OnChip,
  ): void {
    const { rows } = this;
    const at = rows.add();
    if (at === undefined) return;
    const { right, up, middle } = FACES[tile.face] as Face;
    const across = 2 ** tile.level;
    // How many squares of the page one square of the net is across, and where the tile begins in the page.
    const net = (over = tile) => {
      const share = 2 ** (over.level - tile.level);
      return [share, (tile.x * share - over.x) * SQUARES, (tile.y * share - over.y) * SQUARES];
    };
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
    rows.broken(at + 20, Math.PI / 2 / across / SQUARES, heights?.step ?? 0, flat, ...net(heights?.over));
    rows.whole(at + 26, slot, ball);
    rows.broken(at + 28, ...rim.middle, rim.begins);
    rows.whole(at + 32, beside);
    if (heights?.beside) rows.broken(at + 33, heights.beside.step, ...net(heights.beside.over));
  }
}
