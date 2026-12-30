import { beforeAll, describe, expect, test } from 'vitest';
import type { Ground } from '../../contract/ground.ts';
import { apartAt, type HeightsOfTile, heightIn, SQUARES } from '../../contract/heights.ts';
import type { GroundOutside, Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { type Compass, compassAt, type Offset, offsetOf, pairOf, wayTo } from '../../contract/plane.ts';
import { type Direction, pixelAt, type Tile } from '../../contract/tiles.ts';
import { axesOver } from '../../contract/tilt.ts';
import type { Life } from '../../contract/time/life.ts';
import type { View } from '../../contract/view.ts';
import { wordOf } from '../../cook/map/entries.ts';
import type { BallSeen } from '../../engine/brain/globe.ts';
import { type GroundOnBall, landsRead, pagesOfLand } from '../../engine/brain/land.ts';
import { axesOfPlate } from '../../engine/brain/layers.ts';
import type { Box } from '../../engine/plan/eye.ts';
import type { Known } from '../../engine/plan/known.ts';
import {
  boxOf,
  CORNERS_A_ROW,
  coverOver,
  coverShown,
  heldByCover,
  isAnyRising,
  isCoverLate,
  MOST_LANDS,
  ROWS_OF_NET,
  type Strips,
  showsThrough,
  stripsWith,
} from '../../engine/plan/land.ts';
import type {
  AxesSeen,
  LandTile,
  Need,
  Plan,
  Spot,
  StaysPageSeen,
  StaysSeen,
  ThingSeen,
} from '../../engine/plan/plan.ts';
import { type Cooked, coarser, cooked } from '../cook/cooked.ts';
import { heightsOn, type Laid, laidIn, randomOffset } from '../cook/laid.ts';
import { spotUnder } from '../cook/shapes.ts';
import { heightOf } from '../oracles/heights.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { knownFrom } from './cooked.ts';
import { type Chances, chances, WINDOW } from './views.ts';

/*
 * How the land lies in a picture, held against the recipe. The oracle takes one place of the ground after the other,
 * raises it as high as the recipe says, and works out where it stands in the picture.
 */

/** How far a picture reaches from its middle, in widths. */
const [ASIDE, ABOVE] = [WINDOW.across, WINDOW.down].map((side) => side / WINDOW.down / 2) as [number, number];

/** How an eye looks at a place on the ground. */
interface Look {
  readonly spot: Offset;
  readonly width: number;
  readonly heading: number;
  readonly tilt: number;
  /** How far over the ball the middle of the picture lies, in metres. Without it, that lies on the ground. */
  readonly high?: number;
}

const dot = (one: Direction | Spot, other: Direction | Spot) => {
  return one[0] * other[0] + one[1] * other[1] + one[2] * other[2];
};

describe.each(WORLDS)('the land of the town in world %s', { timeout: 60_000 }, (name) => {
  let whole: Cooked;
  let known: Known;
  let laid: Laid;
  let compass: Compass;
  let outside: Outside & { readonly ground: GroundOutside };
  let life: Life;
  beforeAll(async () => {
    whole = await cooked(coarser(tinyWorld(name), 16));
    known = await knownFrom(whole);
    laid = laidIn(whole.block)[0] as Laid;
    compass = compassAt(laid.middle);
    outside = known.outside(laid.ground.of) as typeof outside;
    life = laid.ground.life ?? whole.block.thing(laid.ground.of).life;
  }, 60_000);

  const opened = new Map<PageName, Promise<HeightsOfTile>>();
  function heightsOf(page: PageName): Promise<HeightsOfTile> {
    const heights = opened.get(page) ?? heightsOn(whole.shelf, page);
    opened.set(page, heights);
    return heights;
  }

  function randomLook(lots: Chances, random: ReturnType<typeof randomWholes>): Look {
    return {
      spot: randomOffset(random, laid),
      width: 10 ** lots.between(1, 3.3),
      heading: lots.between(0, 360),
      tilt: lots.isSo() ? 45 : 0,
    };
  }

  /** The middle of the picture, as the way to it from the middle of the ball and how far that is. */
  function middleOf({ spot, high }: Look): { readonly way: Direction; readonly far: number } {
    const { ground, flat, radius } = laid;
    return {
      way: wayTo(compass, spot, radius),
      far: radius + (high ?? heightOf(ground as Ground, flat, spot)),
    };
  }

  /** What the brain is given: the ball as the eye sees it, with the ground on it. */
  function asked(look: Look): { readonly view: View; readonly on: GroundOnBall } {
    const { way, far } = middleOf(look);
    const { right, up, toward } = axesOver({ middle: pairOf(way) }, look);
    const along = (axis: 0 | 1 | 2): Spot => [right[axis], up[axis], toward[axis]];
    const place = outside.place as GroundOnBall['place'];
    const under = known.outside(outside.parent as string) as Outside;
    const ball: BallSeen = {
      outside: under,
      axes: axesUnder([along(0), along(1), along(2)], place.plate ?? NO_PLATE, under),
      at: [right, up, toward].map((axis) => (-far / look.width) * dot(way, axis)) as unknown as Spot,
      radius: laid.radius / look.width,
      metre: 1 / look.width,
      // So close to the ground the picture is flat, and as wide in front as it is at its middle.
      perspective: 0,
      wide: 1,
      gone: 1,
    } as BallSeen;
    const view = { width: look.width, date: life.start.date } as View;
    return { view, on: { ball, outside, ground: outside.ground, place, there: 1 } };
  }

  /** The axes of the ball at that date, on which a plate has gone with the town to where the eye looks at it. */
  function axesUnder(ofPlate: AxesSeen, plate: string, ball: Outside): AxesSeen {
    const still: AxesSeen = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    const turned = axesOfPlate(plate, ball, still, life.start.date);
    const three = [0, 1, 2] as const;
    return three.map((axis) => {
      return three.map((side) => {
        return three.reduce<number>((sum, at) => sum + ofPlate[at][side] * turned[at][axis], 0);
      });
    }) as unknown as AxesSeen;
  }

  /** Where a place of the ground stands in the picture, as high as the recipe says that it lies. */
  function inPicture(look: Look, at: Offset): Spot {
    const { ground, flat, radius } = laid;
    return raisedTo(look, at, radius + heightOf(ground as Ground, flat, at));
  }

  /** Where a place stands in the picture that lies so many metres from the middle of the ball. */
  function raisedTo(look: Look, at: Offset, high: number): Spot {
    const { way: middle, far } = middleOf(look);
    const { right, up, toward } = axesOver({ middle: pairOf(middle) }, look);
    const way = wayTo(compass, at, laid.radius);
    const from = [0, 1, 2].map((axis) => {
      return (high * (way[axis] as number) - far * (middle[axis] as number)) / look.width;
    }) as unknown as Direction;
    return [dot(from, right), dot(from, up), dot(from, toward)];
  }

  /** The other way round: which place of level ground, as high as the middle of the picture, stands at a place in it. */
  function shownAt(look: Look, x: number, y: number): Offset {
    const { way: middle, far } = middleOf(look);
    const { right, up, toward } = axesOver({ middle: pairOf(middle) }, look);
    const [aside, above] = [
      x * look.width + far * dot(middle, right),
      y * look.width + far * dot(middle, up),
    ];
    const nearer = Math.sqrt(far * far - aside * aside - above * above);
    const way = [0, 1, 2].map((axis) => {
      return aside * (right[axis] ?? 0) + above * (up[axis] ?? 0) + nearer * (toward[axis] ?? 0);
    }) as unknown as Direction;
    return offsetOf(compass, way, laid.radius);
  }

  /** How far from its middle a ground is whole. From there on it goes over into its ball. */
  function wholeTo({ width }: Look): number {
    const edge = laid.ground.across / 2;
    return edge - Math.min(width / 5, edge / 4);
  }

  /** A place on the ground that a picture may show. */
  function placeNear(look: Look, random: ReturnType<typeof randomWholes>): Offset {
    const reach = 1.4 * look.width;
    const by = () => (random(-1000, 1001) / 1000) * reach;
    return [look.spot[0] + by(), look.spot[1] + by()];
  }

  /** One that it may show also where the ground lies far over its middle, or under it: some place on a line of sight. */
  function placeSeenFrom(look: Look, random: ReturnType<typeof randomWholes>): Offset {
    const [x, y] = [ASIDE, ABOVE].map((half) => (random(-1000, 1001) / 1000) * half) as [number, number];
    const { heights } = outside.ground;
    const [lowest, highest] = [heights?.lowest ?? 0, heights?.highest ?? 0];
    const height = lowest + (random(0, 1001) / 1000) * (highest - lowest);
    // Ground so high over the middle is seen where the level one lies that is so much further down in the picture.
    const down =
      ((laid.radius + height - middleOf(look).far) * Math.sin((look.tilt * Math.PI) / 180)) / look.width;
    return shownAt(look, x, y - down);
  }

  test('every place that a picture shows lies on one tile of the net, as high as the recipe says', async () => {
    const [lots, random] = [chances(300n), randomWholes(301n)];
    let checked = 0;
    for (let round = 0; round < 300; round += 1) {
      const look = randomLook(lots, random);
      const { view, on } = asked(look);
      const { lands, needs } = landsRead(known, view, WINDOW, [on]);
      expect(needs).toEqual([]);
      const tiles = new Map(
        lands.flatMap(({ tiles }) => tiles.map((one) => [wordOf(one.tile), one] as const)),
      );
      expect(tiles.size).toBe(lands.flatMap(({ tiles }) => tiles).length);
      expect(tiles.size).toBeLessThanOrEqual(MOST_LANDS);
      const [first] = tiles.values();
      if (!first) continue;
      const { level } = first.tile;
      for (let place = 0; place < 40; place += 1) {
        const at = placeNear(look, random);
        if (Math.hypot(...at) > laid.ground.across / 2) continue;
        const [x, y] = inPicture(look, at);
        if (Math.abs(x) > ASIDE || Math.abs(y) > ABOVE) continue;
        const way = wayTo(compass, at, laid.radius);
        const spot = spotUnder(way, level);
        const tile = tiles.get(wordOf(spot.tile));
        expect(tile, `${JSON.stringify(look)} shows ${at.join(' ')} at ${x} ${y}`).toBeDefined();
        expect(isDrawn(tile?.squares, spot), `${JSON.stringify(look)} at ${x} ${y}`).toBe(true);
        if (!tile?.heights) throw new Error('Every page is held, and still a tile is flat.');
        const { over = tile.tile, page } = tile.heights;
        const { across, up } = spotUnder(way, over.level);
        const shown = heightIn(await heightsOf(page), across, up);
        const truth = heightOf(laid.ground as Ground, laid.flat, at);
        // Where the net is coarse, a hill that is narrower than its squares is told by their mean.
        const slack = Math.max(pixelAt(laid.radius, over.level), apartAt(laid.radius, over.level) / 6);
        expect(Math.abs(shown - truth)).toBeLessThan(slack);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(1500);
  });

  test('a square of the net is 4 to 8 pixels across, unless that would take too many tiles', () => {
    const [lots, random] = [chances(302n), randomWholes(303n)];
    let fine = 0;
    for (let round = 0; round < 300; round += 1) {
      const look = randomLook(lots, random);
      const { view, on } = asked(look);
      const [land] = landsRead(known, view, WINDOW, [on]).lands;
      const [first] = land?.tiles ?? [];
      if (!first) continue;
      const pixels = (apartAt(laid.radius, first.tile.level) / look.width) * WINDOW.down;
      expect(pixels).toBeGreaterThan(3.9);
      if (pixels <= 8.1) fine += 1;
    }
    expect(fine).toBeGreaterThan(150);
  });

  test('most of the net that lies beside a picture is not drawn', () => {
    const [lots, random] = [chances(304n), randomWholes(305n)];
    const count = { pictures: 0, drawn: 0, inTiles: 0, seen: 0 };
    for (let round = 0; round < 300; round += 1) {
      const look = randomLook(lots, random);
      const { view, on } = asked(look);
      const [land] = landsRead(known, view, WINDOW, [on]).lands;
      const [first] = land?.tiles ?? [];
      if (!land || !first) continue;
      const pixels = (apartAt(laid.radius, first.tile.level) / look.width) * WINDOW.down;
      count.pictures += 1;
      // An eye that leans back sees more of the ground in as many pixels.
      const slant = Math.cos((look.tilt * Math.PI) / 180);
      count.seen += (WINDOW.across * WINDOW.down) / (pixels * pixels * slant);
      count.inTiles += land.tiles.length * SQUARES * SQUARES;
      for (const { squares = [0, 0, 0, 0] } of land.tiles) {
        const [left, bottom, right, top] = squares;
        count.drawn += (right - left) * (top - bottom);
      }
    }
    expect(count.pictures).toBeGreaterThan(150);
    // A picture seldom lies along the rows of the net. So a box round it holds up to twice as much as the picture itself.
    expect(count.drawn / count.seen).toBeLessThan(2);
    expect(count.drawn / count.inTiles).toBeLessThan(0.5);
  });

  test('the ground ends where the recipe says, all the way round', () => {
    const [lots, random] = [chances(306n), randomWholes(307n)];
    let checked = 0;
    for (let round = 0; round < 300; round += 1) {
      const look = randomLook(lots, random);
      const { view, on } = asked(look);
      const [land] = landsRead(known, view, WINDOW, [on]).lands;
      if (!land) continue;
      const { middle, begins, ends } = land.rim;
      const turn = lots.between(0, 2 * Math.PI);
      const straight = (metres: number) => {
        const at: Offset = [metres * Math.sin(turn), metres * Math.cos(turn)];
        const place = raisedTo(look, at, middleOf(look).far);
        return Math.hypot(...place.map((part, axis) => part - (middle[axis] ?? 0)));
      };
      expect(straight(laid.ground.across / 2) / ends).toBeCloseTo(1, 8);
      expect(straight(wholeTo(look)) / begins).toBeCloseTo(1, 8);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(200);
  });

  test('its ball shows through where a picture reaches past the rim, and in no other', () => {
    const [lots, random] = [chances(308n), randomWholes(309n)];
    const count = { through: 0, whole: 0 };
    for (let round = 0; round < 300; round += 1) {
      const look = randomLook(lots, random);
      const { view, on } = asked(look);
      const { lands } = landsRead(known, view, WINDOW, [on]);
      const [land] = lands;
      if (!land) continue;
      const things = [{ thing: land.on, at: on.ball.at } as ThingSeen];
      const isPast = [-1, -0.5, 0, 0.5, 1].some((aside) => {
        return [-1, -0.5, 0, 0.5, 1].some((above) => {
          return Math.hypot(...shownAt(look, aside * ASIDE, above * ABOVE)) > wholeTo(look);
        });
      });
      const plan = { lands, stays: [], things };
      const picture = boxOf([ASIDE, ABOVE]);
      expect(showsThrough(plan, picture), JSON.stringify(look)).toBe(isPast);
      expect(showsThrough(plan, picture, land.on)).toBe(isPast);
      expect(showsThrough(plan, picture, 'block:one/another')).toBe(false);
      for (const onItsWay of [{ risen: 0.9 }, { covered: 0.9 }]) {
        const coming = { ...plan, lands: lands.map((one) => ({ ...one, ...onItsWay })) };
        expect(showsThrough(coming, picture, land.on)).toBe(true);
      }
      count[isPast ? 'through' : 'whole'] += 1;
    }
    expect(Math.min(count.through, count.whole)).toBeGreaterThan(30);
  });

  // The cover of a ground lies on the pages of what stands there.
  test('its cover is late while such a page is missing, and for as long as one that has only just come rises', () => {
    const lands = [{ on: 'block:one/world', risen: 1, covered: 1 }] as unknown as Plan['lands'];
    const holding = (...pages: readonly Partial<StaysPageSeen>[]) => {
      return {
        lands,
        needs: [],
        stays: [{ of: 'block:one/world', risen: 1, pages } as unknown as StaysSeen],
      };
    };
    expect(isCoverLate({ lands, stays: [], needs: [] })).toBe(false);
    expect(isCoverLate({ lands, stays: [], needs: [{ stays: 'a page', bytes: 1 }] })).toBe(true);
    // Heights and other pages say nothing of what covers the ground.
    expect(isCoverLate({ lands, stays: [], needs: [{ heights: 'a page', bytes: 1 }] })).toBe(false);
    expect(isCoverLate(holding({ sunk: 0 }, { sunk: 0 }))).toBe(false);
    expect(isCoverLate(holding({ sunk: 0 }, { sunk: 0.4 }))).toBe(true);
    // What stands in for others goes back into the ground because those are out, and not because it is late.
    expect(isCoverLate(holding({ sunk: 0.4, gone: 0.4 }))).toBe(false);
    expect(isCoverLate(holding({ sunk: 0.5, gone: 0.4 }))).toBe(true);
    // Without a ground close by there is nothing to cover.
    expect(isCoverLate({ ...holding({ sunk: 0.4 }), lands: [] })).toBe(false);
  });

  test('whatever is not out of it in full asks how it looks there', () => {
    const lands = [{ on: 'block:one/world', risen: 1, covered: 0.4 }] as unknown as Plan['lands'];
    const standing = (risen: number, ...sunk: readonly number[]) => {
      return [
        { of: 'block:one/world', risen, pages: sunk.map((sunk) => ({ sunk, gone: sunk })) },
      ] as unknown as readonly StaysSeen[];
    };
    expect(isAnyRising({ lands, stays: standing(1, 0, 0) })).toBe(false);
    expect(isAnyRising({ lands, stays: standing(1, 0, 0.1) })).toBe(true);
    expect(isAnyRising({ lands, stays: standing(0.9, 0, 0) })).toBe(true);
  });

  test('whatever covers a place that a picture shows lies in the part of the cover that is drawn', () => {
    const [lots, random] = [chances(310n), randomWholes(311n)];
    const count = { checked: 0, pastTheEdge: 0 };
    for (let round = 0; round < 300; round += 1) {
      const look = randomLook(lots, random);
      const { view, on } = asked(look);
      const { lands } = landsRead(known, view, WINDOW, [on]);
      const [land] = lands;
      if (!land) continue;
      const plan = {
        lands,
        things: [{ thing: land.on, at: on.ball.at, radius: on.ball.radius } as ThingSeen],
      };
      const { far } = middleOf(look);
      const heightAt = (at: Offset) => heightOf(laid.ground as Ground, laid.flat, at);
      // A tower stands on the ground here and there, and shows its foot in the cover.
      const tower = lots.isSo() ? lots.between(0, look.width / 4) : 0;
      const tall = laid.radius + (outside.ground.heights?.highest ?? 0) + tower - far;
      const shown = tower > 0 ? ([0, tall / look.width] as const) : undefined;
      const [left, bottom, right, top] = coverShown(plan, [ASIDE, ABOVE], shown);
      for (let place = 0; place < 40; place += 1) {
        const at = placeNear(look, random);
        if (Math.hypot(...at) > laid.ground.across / 2) continue;
        const [x, y] = raisedTo(look, at, laid.radius + heightAt(at) + random(0, 2) * tower);
        if (Math.abs(x) > ASIDE || Math.abs(y) > ABOVE) continue;
        const [across, up] = raisedTo(look, at, far);
        // What is this much shorter than a hundredth of a pixel is a rounding.
        const least = 1e-5;
        expect(
          Math.min(across - left, right - across, up - bottom, top - up),
          JSON.stringify(look),
        ).toBeGreaterThan(-least);
        count.checked += 1;
        if (Math.abs(across) > ASIDE || Math.abs(up) > ABOVE) count.pastTheEdge += 1;
      }
      // Who looks straight down sees every place where its cover lies.
      if (look.tilt === 0) expect(Math.max(top - ABOVE, right - ASIDE)).toBeLessThan(0.001);
    }
    expect(count.checked).toBeGreaterThan(1500);
    expect(count.pastTheEdge).toBeGreaterThan(20);
  });

  // Who comes in from afar to a place that nobody has told of has the middle of the picture on the ball, under all hills.
  test('the pictures of the cover hold all the ground that a picture shows, however far over its middle that lies', () => {
    const [lots, random] = [chances(312n), randomWholes(313n)];
    const [lowest, highest] = [outside.ground.heights?.lowest ?? 0, outside.ground.heights?.highest ?? 0];
    const [reach, pixels] = [[ASIDE, ABOVE] as const, [WINDOW.across, WINDOW.down] as const];
    const made = { reaches: 1.25, beside: 9 };
    const count = { checked: 0, inTheMiddle: 0, moved: 0, coarser: 0 };
    const tooTall: number[] = [];
    for (let round = 0; round < 600; round += 1) {
      const more = highest - lowest;
      const high = lots.isSo() ? lots.between(lowest - more, highest + more) : undefined;
      const look = { ...randomLook(lots, random), width: 10 ** lots.between(0, 3.3), ...(high && { high }) };
      const { view, on } = asked(look);
      const { lands } = landsRead(known, view, WINDOW, [on]);
      const [land] = lands;
      if (!land) continue;
      const plan = {
        lands,
        things: [{ thing: land.on, at: on.ball.at, radius: on.ball.radius } as ThingSeen],
      };
      const cover = coverOver(plan, { reach, pixels }, made);
      const [left, bottom, right, top] = heldByCover({ reach, cover }, made.reaches);
      const beside = made.beside / WINDOW.down / cover.fine;
      const { far } = middleOf(look);
      const ups: number[] = [];
      let isAllGround = true;
      for (let place = 0; place < 400 && ups.length < 20; place += 1) {
        const at = placeSeenFrom(look, random);
        if (Math.hypot(...at) > laid.ground.across / 2) {
          isAllGround = false;
          continue;
        }
        const height = heightOf(laid.ground as Ground, laid.flat, at);
        const [x, y] = raisedTo(look, at, laid.radius + height);
        if (Math.abs(x) > ASIDE || Math.abs(y) > ABOVE) continue;
        const [across, up] = raisedTo(look, at, far);
        // They are laid to a whole pixel, so half a one may be gone from what is left beside the ground.
        const least = beside - 0.51 / WINDOW.down;
        expect(Math.min(across - left, right - across), JSON.stringify(look)).toBeGreaterThan(0);
        expect(Math.min(up - bottom, top - up), JSON.stringify(look)).toBeGreaterThan(least);
        ups.push(up);
      }
      count.checked += ups.length;
      if (isAllGround && ups.length === 20) {
        tooTall.push((land.shown[3] - land.shown[1]) / (Math.max(...ups) - Math.min(...ups)));
      }
      if (cover.up === 0 && cover.fine === 1) count.inTheMiddle += 1;
      else if (cover.fine === 1) count.moved += 1;
      else count.coarser += 1;
      expect(cover.up * WINDOW.down).toBeCloseTo(Math.round(cover.up * WINDOW.down), 6);
    }
    expect(count.checked).toBeGreaterThan(4000);
    // The larger it is told, the coarser they are drawn. Of 20 places the outermost lie a tenth within what is shown.
    expect(tooTall.length).toBeGreaterThan(50);
    expect(tooTall.reduce((sum, one) => sum + one, 0) / tooTall.length).toBeLessThan(1.3);
    expect(
      Math.min(count.inTheMiddle, count.moved, 5 * count.coarser),
      JSON.stringify(count),
    ).toBeGreaterThan(20);
  });

  test('the finest heights that are held stand in for those that are missing, and only those are asked for', async () => {
    const [lots, random] = [chances(304n), randomWholes(305n)];
    let standIns = 0;
    for (let round = 0; round < 40; round += 1) {
      const gone = new Map<PageName, boolean>();
      const isMissing = (page: PageName) => {
        const is = gone.get(page) ?? lots.isSo();
        gone.set(page, is);
        return is;
      };
      const some = await knownFrom(whole, isMissing);
      const look = randomLook(lots, random);
      const { view, on } = asked(look);
      const all = landsRead(known, view, WINDOW, [on]);
      const { lands, needs, restsOn } = landsRead(some, view, WINDOW, [on]);
      const wanted = new Set(pagesOfLand(known, view, WINDOW, [on]).flatMap(heightsIn));
      expect(new Set(needs.flatMap(heightsIn))).toEqual(new Set([...wanted].filter(isMissing)));
      const own = new Map(
        all.lands.flatMap(({ tiles }) => tiles.map((one) => [wordOf(one.tile), one] as const)),
      );
      for (const one of lands.flatMap(({ tiles }) => tiles)) {
        const whole = own.get(wordOf(one.tile));
        if (one.heights) {
          expect(isMissing(one.heights.page)).toBe(false);
          expect(restsOn.pages).toContain(one.heights.page);
          expect(isOver(one.heights.over ?? one.tile, one.tile)).toBe(true);
        }
        if (!whole?.heights) continue;
        if (!isMissing(whole.heights.page)) expect(one.heights?.page).toBe(whole.heights.page);
        else if (one.heights) {
          expect((one.heights.over as Tile).level).toBeLessThan((whole.heights.over ?? whole.tile).level);
          standIns += 1;
        }
      }
    }
    expect(standIns).toBeGreaterThan(20);
  });
});

function heightsIn(need: Need): readonly PageName[] {
  return 'heights' in need ? [need.heights] : [];
}

/** Whether a place on a tile lies in some squares of its net, with half a square to spare on every side that has more. */
function isDrawn(squares: Box | undefined, { across, up }: ReturnType<typeof spotUnder>): boolean {
  if (!squares) return false;
  const [left, bottom, right, top] = squares;
  const isIn = (share: number, from: number, to: number) => {
    const at = share * SQUARES;
    return (from === 0 || at >= from + 0.5) && (to === SQUARES || at <= to - 0.5);
  };
  return isIn(across, left, right) && isIn(up, bottom, top);
}

/** Whether a tile lies over another, or is the same. */
function isOver(over: Tile, { face, level, x, y }: LandTile['tile']): boolean {
  const wider = 2 ** (level - over.level);
  return over.face === face && over.x === Math.floor(x / wider) && over.y === Math.floor(y / wider);
}

describe('the strips of a net', () => {
  /** Which squares some strips draw, as the shader finds the corners of each: `raise` in `land.wgsl`. */
  function drawnBy({ corners, rows, firstCorner, firstRow }: Strips): { row: number; squares: Set<string> } {
    const squares = new Set<string>();
    const tiles = new Set<number>();
    for (let instance = firstRow; instance < firstRow + rows; instance += 1) {
      tiles.add(Math.floor(instance / ROWS_OF_NET));
      for (let along = firstCorner; along + 3 < firstCorner + corners; along += 2) {
        squares.add(`${(along >> 1) - 1} ${(instance % ROWS_OF_NET) - 1}`);
      }
    }
    expect(tiles.size).toBe(1);
    return { row: [...tiles][0] as number, squares };
  }

  test.each<[string, Box, Box]>([
    [
      'a whole tile, with what hangs down all round it',
      [0, 0, SQUARES, SQUARES],
      [-1, -1, SQUARES + 1, SQUARES + 1],
    ],
    ['some squares in the middle of one', [30, 50, 41, 52], [30, 50, 41, 52]],
    ['a single square at a corner', [0, SQUARES - 1, 1, SQUARES], [-1, SQUARES - 1, 1, SQUARES + 1]],
    ['a part along its right edge', [100, 7, SQUARES, 9], [100, 7, SQUARES + 1, 9]],
  ])('draw %s', (_, box, [left, bottom, right, top]) => {
    for (const row of [0, 3, MOST_LANDS - 1]) {
      const own = drawnBy(stripsWith(box, row));
      expect(own.row).toBe(row);
      expect(own.squares.size).toBe((right - left) * (top - bottom));
      for (const [x, y] of [
        [left, bottom],
        [right - 1, bottom],
        [left, top - 1],
        [right - 1, top - 1],
      ]) {
        expect(own.squares).toContain(`${x} ${y}`);
      }
    }
  });

  test('of a whole tile are all that a net has', () => {
    expect(stripsWith([0, 0, SQUARES, SQUARES], 2)).toEqual({
      corners: CORNERS_A_ROW,
      rows: ROWS_OF_NET,
      firstCorner: 0,
      firstRow: 2 * ROWS_OF_NET,
    });
  });
});
