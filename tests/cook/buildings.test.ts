import { beforeAll, describe, expect, test } from 'vitest';
import type { Building, Style } from '../../contract/buildings.ts';
import { cross } from '../../contract/directions.ts';
import { type Ground, heightAt } from '../../contract/ground.ts';
import {
  NEVER,
  NO_MODEL,
  STAY_BYTES,
  STEPS_A_METRE,
  STEPS_ACROSS,
  STEPS_ROUND,
  SURENESS,
  stepOfSize,
} from '../../contract/lives.ts';
import { compassAt, type Offset, offsetOf, wayTo } from '../../contract/plane.ts';
import { type Direction, directionIn, FACES, type Face } from '../../contract/tiles.ts';
import { TILT } from '../../contract/tilt.ts';
import { type ExactDate, isDuring } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { ballUnder, blockOf } from '../../cook/block.ts';
import { buildingsOn } from '../../cook/ground/buildings.ts';
import { reliefOf } from '../../cook/ground/heights.ts';
import { sidesOf } from '../../cook/ground/sides.ts';
import { standingOf } from '../../cook/ground/standing.ts';
import { stretchOf } from '../../cook/map/keys.ts';
import { faultsIn } from '../../cook/prove.ts';
import { type Crew, gatherCrew } from '../../cook/work/crew.ts';
import { type Dress, dressIn, dressOf } from '../../kit/templates/building/dress.ts';
import { facesOf } from '../../kit/templates/building/faces.ts';
import { type Placed, solidOf } from '../../kit/templates/building/from-recipe.ts';
import { bytesOf, type Sight, solidAt } from '../../kit/templates/building/packed.ts';
import type { Solid } from '../../kit/templates/building/solid.ts';
import { placeOnGround } from '../oracles/ground.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked, entriesAt } from './cooked.ts';
import { laidIn } from './laid.ts';
import { opened, staysNamed } from './loader.ts';

/* The buildings of a town, from its recipe onto the pages, read back as the engine will read them. */

/** A building as a page tells of it. */
interface OnPage {
  readonly from: ExactDate;
  readonly to?: ExactDate;
  /** Where its middle lies on the sheet of its ground, and where a place one metre to the north of it by its own word. */
  readonly at: Offset;
  readonly north: Offset;
  readonly height: number;
  readonly size: number;
  readonly sure: string;
  readonly dress: Dress;
  readonly solid: Solid;
  readonly sight: Sight;
}

async function onPagesOf({ shelf, record }: Cooked, middle: Offset, radius: number): Promise<OnPage[]> {
  const compass = compassAt(middle);
  const found: OnPage[] = [];
  for (const name of record.makings.flatMap(({ sort, pages }) => (sort === 'stays' ? pages : []))) {
    const page = await opened(shelf, name);
    if (!('stays' in page)) throw new Error('This is no page of stays.');
    const { header, stays } = page;
    const view = new DataView(stays.table.buffer);
    let next = 0;
    for (let row = 0; row < header.entries; row += 1) {
      const byte = row * STAY_BYTES;
      const three = (at: number) => view.getUint32(byte + at, true) % 2 ** 24;
      const way = directionIn(header.tile, three(4) / STEPS_ACROSS, three(8) / STEPS_ACROSS);
      const [start, end] = [view.getUint16(byte, true), view.getUint16(byte + 2, true)];
      expect(view.getUint8(byte + 7)).toBe(NO_MODEL);
      const { solid, sight, next: after } = solidAt(stays.shapes, next);
      next = after;
      const facing = facingOf(header.tile.face, way, view.getUint16(byte + 20, true));
      const at = offsetOf(compass, way, radius);
      const further = [0, 1, 2].map((axis) => {
        return (way[axis] as number) + (facing[axis] as number) / radius;
      }) as unknown as Direction;
      const [east, north] = offsetOf(compass, further, radius);
      found.push({
        from: stays.dates[start] as ExactDate,
        ...(end !== NEVER && { to: stays.dates[end] as ExactDate }),
        at,
        north: [east - at[0], north - at[1]],
        height: header.base + three(24) / STEPS_A_METRE,
        size: view.getUint8(byte + 22),
        sure: SURENESS[view.getUint8(byte + 11)] as string,
        dress: dressIn(stays.table.subarray(byte + 27, byte + 32)),
        solid,
        sight,
      });
    }
    expect(next).toBe(header.shapes);
  }
  return found;
}

/** The way that something faces which is turned so far from the way up on its face of the cube. */
function facingOf(face: number, way: Direction, turn: number): Direction {
  const right = unit(cross((FACES[face] as Face).up, way));
  const ahead = cross(way, right);
  const angle = (turn / STEPS_ROUND) * 2 * Math.PI;
  const along = (axis: 0 | 1 | 2) => Math.sin(angle) * right[axis] + Math.cos(angle) * ahead[axis];
  return [along(0), along(1), along(2)];
}

function unit(way: Direction): Direction {
  const length = Math.hypot(...way);
  return [way[0] / length, way[1] / length, way[2] / length];
}

describe.each(WORLDS)('the buildings of the town in world %s', { timeout: 60_000 }, (name) => {
  const world = coarser(tinyWorld(name), 16);
  let whole: Cooked;
  let pages: OnPage[];
  let built: { readonly building: Building; readonly style: Style; readonly placed: Placed }[];
  let ground: Ground;

  beforeAll(async () => {
    whole = await cooked(world);
    const [laid] = laidIn(whole.block);
    if (!laid) throw new Error('This world has no ground.');
    ground = laid.ground;
    const relief = reliefOf(whole.block, ground);
    built = ground.buildings.map((building) => {
      const style = ground.styles.find(({ name }) => name === building.style) as Style;
      const placed = solidOf(building, style, (at) => (relief ? heightAt(relief, at) : 0));
      return { building, style, placed: placed as Placed };
    });
    pages = await onPagesOf(whole, laid.middle, laid.radius);
  });

  /** The building of the pages that stands where one of the recipe does, for the same years. */
  function pageOf({ building, placed }: (typeof built)[number]): OnPage {
    const { from, to } = lastsOf(building);
    const near = (one: OnPage) => Math.hypot(one.at[0] - placed.place[0], one.at[1] - placed.place[1]);
    const [nearest] = pages
      .filter((one) => sameDate(one.from, from) && (one.to ? sameDate(one.to, to) : !building.life?.end))
      .sort((a, b) => near(a) - near(b));
    if (!nearest) throw new Error('No page tells of a building of these years.');
    return nearest;
  }

  function lastsOf({ life }: Building) {
    return stretchOf(life ?? ground.life ?? whole.block.thing(ground.of).life, world.release.present);
  }

  test('each stand on one page, where the recipe has them, and turned as they are there', () => {
    expect(pages).toHaveLength(built.length);
    expect(new Set(built.map(pageOf)).size).toBe(built.length);
    for (const one of built) {
      const { at, north, height, solid } = pageOf(one);
      const { place, ground: high, solid: made } = one.placed;
      const size = Math.max(made.height + made.roof.height, 1);
      expect(Math.hypot(at[0] - place[0], at[1] - place[1])).toBeLessThan(size / 1000);
      // A corner that lies 100 m off is out of its place by less than a centimetre.
      expect(Math.hypot(north[0], north[1] - 1)).toBeLessThan(1e-4);
      expect(Math.abs(height - high)).toBeLessThanOrEqual(1 / STEPS_A_METRE);
      expect(solid).toEqual(made);
    }
  });

  test('have the size, the dress and the evidence that the recipe gives them', () => {
    for (const one of built) {
      const { size, dress, sure } = pageOf(one);
      const { solid } = one.placed;
      const corners = solid.plan.outline;
      const widest = Math.max(
        ...corners.flatMap((a) => corners.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1]))),
      );
      // No box round a plan is longer than its two furthest corners are apart.
      expect(size).toBeLessThanOrEqual(stepOfSize(Math.max(widest, solid.height + solid.roof.height)));
      expect(size).toBeGreaterThanOrEqual(stepOfSize(solid.height + solid.roof.height));
      expect(size).toBeGreaterThanOrEqual(stepOfSize(widest / 1.5));
      expect(dress).toEqual(dressIn(dressOf(one.building, one.style)));
      expect(sure).toBe('made up');
    }
  });

  test('show the sides that the one angle sees when all of the town is looked at in one go', () => {
    const facing = { heading: ground.heading, tilt: TILT };
    const standing = built.map(({ building, placed }) => {
      const { solid, place, ground } = placed;
      return standingOf(solid, facesOf(solid), [...place, ground], lastsOf(building));
    });
    for (const [at, sight] of sidesOf(facing, standing).entries()) {
      const one = built[at] as (typeof built)[number];
      const { solid, sight: found } = pageOf(one);
      expect(bytesOf(solid, found)).toEqual(bytesOf(one.placed.solid, sight));
    }
  });

  test('are found through the directory on any date, and nothing in it is too many or missing', async () => {
    const { of } = ground;
    const { middle, radius } = laidIn(whole.block)[0] as { middle: Offset; radius: number };
    const ball = placeOnGround(world, of);
    expect(ball).toBeDefined();
    const [entry] = await entriesAt(whole.directory, { holds: 'thing', of });
    const outside = entry?.way.findLast(({ lives }) => lives);
    const lives = outside?.lives?.[0];
    if (!outside || !lives) throw new Error('No outside tells of what stands there.');
    for (const { building, placed } of built) {
      const { from, to } = lastsOf(building);
      const way = wayTo(compassAt(middle), placed.place, radius);
      const face = FACES.map(({ middle }) =>
        way.reduce((sum, along, axis) => sum + along * (middle[axis] as number), 0),
      );
      const { right, up, middle: ahead } = FACES[face.indexOf(Math.max(...face))] as Face;
      const share = (side: Direction) => {
        const dot = (axis: Direction) => way[0] * axis[0] + way[1] * axis[1] + way[2] * axis[2];
        return Math.atan2(dot(side), dot(ahead)) / (Math.PI / 2) + 0.5;
      };
      const tiles = 2 ** lives.finest;
      const tile = {
        face: face.indexOf(Math.max(...face)),
        level: lives.finest,
        x: Math.floor(share(right) * tiles),
        y: Math.floor(share(up) * tiles),
      };
      const named = await staysNamed(whole.directory, { of: outside.id, ...lives }, tile, from);
      expect(named.length).toBeGreaterThan(0);
      expect(named.every(({ dates }) => isDuring(from, dates))).toBe(true);
      expect(sameDate(from, to)).toBe(false);
    }
    const faults = await faultsIn(world, whole.shelf);
    expect(faults.filter((fault) => fault.includes('leads to page') || fault.includes('stands on'))).toEqual(
      [],
    );
  });

  test('are looked at once, and never again while the town stays as it is', async () => {
    const asked: string[] = [];
    const alone = gatherCrew(1);
    const crew: Crew = {
      work(name, given) {
        asked.push(name);
        return alone.work(name, given);
      },
      dismiss: () => alone.dismiss(),
    };
    const again = await cooked(world, crew, whole);
    expect(again.record).toEqual(whole.record);
    expect(asked).toEqual([]);
    const painted = withBuildings(world, (building) => ({ ...building, wallColour: '#123456' }));
    const other = await cooked(painted, crew, whole);
    // A colour hides nothing. The pages change, and what is seen of the buildings does not.
    expect(asked).toEqual([]);
    const { middle, radius } = laidIn(other.block)[0] as { middle: Offset; radius: number };
    const inColour = await onPagesOf(other, middle, radius);
    for (const { dress } of inColour) {
      // Red and blue are kept in 31 steps, and green in 63.
      for (const [at, asked] of [0x12, 0x34, 0x56].entries()) {
        expect(Math.abs((dress.wallColour[at] as number) - asked)).toBeLessThanOrEqual(255 / 62 + 0.5);
      }
    }
    const taller = withBuildings(world, (building) => ({ ...building, height: building.height + 1 }));
    await cooked(taller, crew, whole);
    expect(new Set(asked)).toEqual(new Set(['look at buildings']));
  });
});

test('a building that gets one more storey is two stays, and both know how long the whole of it is there', () => {
  const day = (day: number) => ({ date: { day, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } });
  const whole = { start: day(600_000), end: day(640_000) };
  const world = tinyWorld('one');
  const parts = world.parts.map((part) => {
    if (part.kind !== 'ground') return part;
    const [one] = part.buildings as [Building];
    const lower = { ...one, height: 6, life: { ...whole, end: day(610_000) }, whole };
    return {
      ...part,
      buildings: [one, lower, { ...lower, height: 9, life: { ...whole, start: day(610_000) } }],
    };
  });
  const block = blockOf({ ...world, parts });
  const [ground] = block.things.flatMap((id) => block.ground(id) ?? []);
  const ball = ballUnder(block, (ground as Ground).of)?.of as string;
  const [carried] = buildingsOn(block, ball);
  const [alone, lower, higher] = carried?.value.standing ?? [];
  expect(alone).not.toHaveProperty('whole');
  for (const step of [lower, higher]) expect(step?.whole).toEqual(whole);
  // The same place is what gives them the same number by chance.
  expect(higher?.way).toEqual(lower?.way);
  expect(higher?.size).toBeGreaterThan(lower?.size as number);
});

function sameDate(one: ExactDate, other: ExactDate): boolean {
  return one.day === other.day && one.nanoseconds === other.nanoseconds;
}

function withBuildings(world: World, change: (building: Building) => Building): World {
  const parts = world.parts.map((part) => {
    return part.kind === 'ground' ? { ...part, buildings: part.buildings.map(change) } : part;
  });
  return { ...world, parts };
}
