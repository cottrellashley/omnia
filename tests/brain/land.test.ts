import { beforeAll, describe, expect, test } from 'vitest';
import type { Ground } from '../../contract/ground.ts';
import { apartAt, type HeightsOfTile, heightIn } from '../../contract/heights.ts';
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
import type { Known } from '../../engine/plan/known.ts';
import { coverFrom, coverShown, MOST_LANDS, showsThrough } from '../../engine/plan/land.ts';
import type { AxesSeen, LandTile, Need, Spot, ThingSeen } from '../../engine/plan/plan.ts';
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

/** How an eye looks at a place on the ground, or so many metres over it. */
interface Look {
  readonly spot: Offset;
  readonly up?: number;
  readonly width: number;
  readonly heading: number;
  readonly tilt: number;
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
  function middleOf({ spot, up = 0 }: Look): { readonly way: Direction; readonly far: number } {
    const { ground, flat, radius } = laid;
    return { way: wayTo(compass, spot, radius), far: radius + heightOf(ground as Ground, flat, spot) + up };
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

  /**
   * The other way round: which place of level ground stands at a place in the picture. That ground lies as high as the middle
   * of the picture, or so many metres from the middle of the ball.
   */
  function shownAt(look: Look, x: number, y: number, far = middleOf(look).far): Offset {
    const { way: middle, far: ofMiddle } = middleOf(look);
    const { right, up, toward } = axesOver({ middle: pairOf(middle) }, look);
    const [aside, above] = [
      x * look.width + ofMiddle * dot(middle, right),
      y * look.width + ofMiddle * dot(middle, up),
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
        const tile = tiles.get(wordOf(spotUnder(way, level).tile));
        expect(tile, `${JSON.stringify(look)} shows ${at.join(' ')} at ${x} ${y}`).toBeDefined();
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
      expect(showsThrough(plan, [ASIDE, ABOVE]), JSON.stringify(look)).toBe(isPast);
      expect(showsThrough(plan, [ASIDE, ABOVE], land.on)).toBe(isPast);
      expect(showsThrough(plan, [ASIDE, ABOVE], 'block:one/another')).toBe(false);
      for (const onItsWay of [{ risen: 0.9 }, { covered: 0.9 }]) {
        const coming = { ...plan, lands: lands.map((one) => ({ ...one, ...onItsWay })) };
        expect(showsThrough(coming, [ASIDE, ABOVE], land.on)).toBe(true);
      }
      count[isPast ? 'through' : 'whole'] += 1;
    }
    expect(Math.min(count.through, count.whole)).toBeGreaterThan(30);
  });

  test('the cover of what a picture shows in its middle lies in the middle of the cover, also far below a roof', () => {
    const [lots, random] = [chances(312n), randomWholes(313n)];
    let checked = 0;
    for (let round = 0; round < 300; round += 1) {
      const eye = randomLook(lots, random);
      const look = { ...eye, up: lots.between(0, 3 * eye.width) };
      const { view, on } = asked(look);
      const { lands } = landsRead(known, view, WINDOW, [on]);
      const [land] = lands;
      const { far } = middleOf(look);
      // As high as the ground lies there on the whole. Is that place well within the ground, the picture shows it.
      const about = shownAt(look, 0, 0, laid.radius);
      if (!land || Math.hypot(...about) > 0.4 * laid.ground.across) continue;
      const { overMiddle = Number.NaN } = land;
      const at = shownAt(look, 0, 0, far + overMiddle * look.width);
      // The net may be coarser than the ground is.
      const [first] = land.tiles;
      const level = Math.min(first?.tile.level ?? 0, outside.ground.heights?.finest ?? 0);
      const slack = (pixelAt(laid.radius, level) + apartAt(laid.radius, level) / 6) / look.width;
      const [x, y] = inPicture(look, at);
      expect(Math.hypot(x, y), JSON.stringify(look)).toBeLessThan(slack + 0.01);
      const things = [{ thing: land.on, at: on.ball.at, radius: on.ball.radius } as ThingSeen];
      const from = coverFrom({ lands, things }, [WINDOW.across, WINDOW.down]);
      const laidAt = raisedTo(look, at, far);
      for (const axis of [0, 1] as const) {
        expect(Math.abs((laidAt[axis] ?? 0) - from[axis])).toBeLessThan(slack + 0.01);
        expect(from[axis] * WINDOW.down).toBeCloseTo(Math.round(from[axis] * WINDOW.down), 6);
      }
      // Who looks straight down sees every place where its cover lies.
      if (look.tilt === 0) expect(from.map(Math.abs)).toEqual([0, 0]);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(100);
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

/** Whether a tile lies over another, or is the same. */
function isOver(over: Tile, { face, level, x, y }: LandTile['tile']): boolean {
  const wider = 2 ** (level - over.level);
  return over.face === face && over.x === Math.floor(x / wider) && over.y === Math.floor(y / wider);
}
