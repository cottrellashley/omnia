import { beforeAll, describe, expect, test } from 'vitest';
import { type Ground, heightAt } from '../../contract/ground.ts';
import {
  type File,
  type GroundCrowd,
  type Group,
  roundsADay,
  type Stood,
} from '../../contract/ground-crowds.ts';
import type { Offset } from '../../contract/plane.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { STRAY } from '../../cook/ground/cover.ts';
import { reliefOf } from '../../cook/ground/heights.ts';
import { cornersOf, lengthOf } from '../../cook/ground/lines.ts';
import { stretchOf } from '../../cook/map/keys.ts';
import { sortOfCrowd } from '../../kit/looks/crowds.ts';
import { type Stretch, someOfCrowdAt, type TreeStood } from '../../kit/templates/crowd/packed.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked } from './cooked.ts';
import { laidIn } from './laid.ts';
import { type RowOnPage, rowsOnPages } from './on-pages.ts';

/* What is on a piece of ground by the many, from its recipe onto the pages, read back as the engine will read it. */

/** A tree on the sheet of its ground, for some years. */
interface Tree {
  readonly at: Offset;
  /** How high its foot lies over the ball. */
  readonly foot: number;
  readonly high: number;
  readonly wide: number;
  readonly from: ExactDate;
  readonly to?: ExactDate;
}

/** A tree is told in steps of a quarter of a metre. */
const TREE_STEP = 1 / 4;

describe.each(WORLDS)('what is on the ground by the many in world %s', { timeout: 60_000 }, (name) => {
  const world = coarser(tinyWorld(name), 16);
  let whole: Cooked;
  let ground: Ground;
  let rows: RowOnPage[];
  let heightOf: (at: Offset) => number;

  beforeAll(async () => {
    whole = await cooked(world);
    const [laid] = laidIn(whole.block);
    if (!laid) throw new Error('This world has no ground.');
    ground = laid.ground;
    const relief = reliefOf(whole.block, ground);
    heightOf = (at) => (relief ? heightAt(relief, at) : 0);
    rows = (await rowsOnPages(whole, laid.middle, laid.radius)).filter(({ isCrowd }) => isCrowd);
  });

  function lastsOf(crowd: GroundCrowd, group: Group) {
    const life = group.life ?? crowd.life ?? ground.life ?? whole.block.thing(ground.of).life;
    return stretchOf(life, world.release.present);
  }

  /** The corners of a line, with its bends. */
  function lineOf({ along, bends }: File) {
    return cornersOf(along, { bends, isClosed: false, most: ground.detail * STRAY });
  }

  /** Where something lies on the sheet, from how far it is to the right of a row of a page and ahead of it. */
  function onSheet({ at, ahead }: RowOnPage, [right, further]: Offset): Offset {
    const [east, north] = ahead;
    return [at[0] + right * north + further * east, at[1] - right * east + further * north];
  }

  test('has each tree once, where the recipe has it, on its ground, and for its years', () => {
    const trees = rows.flatMap((row): Tree[] => {
      const some = someOfCrowdAt(row.shape.bytes, row.shape.begins);
      if ('files' in some) return [];
      expect(row.size).toBeGreaterThan(0);
      return some.map(({ at, up, ...size }: TreeStood) => ({
        ...size,
        at: onSheet(row, at),
        foot: row.height + up,
        from: row.from,
        ...(row.to && { to: row.to }),
      }));
    });
    const told = ground.crowds.flatMap((crowd) => {
      return crowd.groups.flatMap((group) => {
        return 'stand' in group ? group.stand.map((stood) => ({ stood, ...lastsOf(crowd, group) })) : [];
      });
    });
    expect(told.length).toBeGreaterThan(2);
    expect(trees).toHaveLength(told.length);
    const left = new Set(trees);
    for (const { stood, from, to } of told) {
      const [east, north, high, wide]: Stood = stood;
      const found = [...left].find(({ at }) => Math.hypot(at[0] - east, at[1] - north) < TREE_STEP);
      if (!found) throw new Error(`No page has the tree at ${east}, ${north}.`);
      left.delete(found);
      expect(Math.abs(found.high - high)).toBeLessThanOrEqual(TREE_STEP / 2);
      expect(Math.abs(found.wide - wide)).toBeLessThanOrEqual(TREE_STEP / 2);
      expect(Math.abs(found.foot - heightOf([east, north]))).toBeLessThan(TREE_STEP);
      expect(found.from).toEqual(from);
      expect(found.to ?? to).toEqual(to);
    }
  });

  test('has every line in stretches that join, on its ground, with the same word for all of them', () => {
    const lines = ground.crowds.flatMap((crowd) => {
      return crowd.groups.flatMap((group) => ('along' in group ? [{ crowd, file: group }] : []));
    });
    expect(lines.length).toBeGreaterThan(0);
    const stretches = rows.flatMap((row) => {
      const some = someOfCrowdAt(row.shape.bytes, row.shape.begins);
      return 'files' in some ? [{ row, some }] : [];
    });
    const seen = new Set<Stretch>();
    for (const { crowd, file } of lines) {
      const line = lineOf(file);
      const own = stretches
        .filter(({ row, some }) => isOf(row, some, { crowd, file, long: lengthOf(line) }))
        .sort((one, other) => one.some.begins - other.some.begins);
      expect(own.length).toBeGreaterThan(0);
      // Chance rounds how many there are in a file up or down, and a file with nobody in it is left out.
      for (const { aside, many } of own[0]?.some.files ?? []) {
        expect(Math.abs(many - lengthOf(line) / file.apart)).toBeLessThanOrEqual(1);
        expect(many).toBeGreaterThanOrEqual(1);
        expect(file.aside.some((told) => Math.abs(told - aside) <= 1 / 32)).toBe(true);
      }
      const { from, to } = lastsOf(crowd, file);
      let gone = 0;
      let before = line[0] as Offset;
      for (const { row, some } of own) {
        seen.add(some);
        expect(row.from).toEqual(from);
        expect(row.to ?? to).toEqual(to);
        expect(some).toMatchObject({ rounds: own[0]?.some.rounds, chance: own[0]?.some.chance });
        expect(some.files).toEqual(own[0]?.some.files);
        expect(some.begins).toBeCloseTo(gone, 0);
        const corners = some.corners.map(({ at }) => onSheet(row, at));
        expect(apart(corners[0] as Offset, before)).toBeLessThan(0.2);
        for (const [at, corner] of corners.entries()) {
          expect(awayFrom(line, corner)).toBeLessThan(0.2);
          const foot = row.height + (some.corners[at] as Stretch['corners'][number]).up;
          expect(Math.abs(foot - heightOf(corner))).toBeLessThan(0.2);
        }
        gone += lengthOf(corners);
        before = corners.at(-1) as Offset;
      }
      expect(apart(before, line.at(-1) as Offset)).toBeLessThan(0.2);
      expect(gone).toBeCloseTo(lengthOf(line), 0);
    }
    expect(seen.size).toBe(stretches.length);
  });
});

interface LineTold {
  readonly crowd: GroundCrowd;
  readonly file: File;
  readonly long: number;
}

/** Whether a stretch belongs to a line of the recipe. No two lines of these worlds are as long and as fast as each other. */
function isOf({ own }: RowOnPage, { long, rounds }: Stretch, line: LineTold): boolean {
  const { crowd, file } = line;
  const isLook = sortOfCrowd(own[0] as number)?.name === crowd.look;
  return (
    isLook &&
    Math.abs(long - line.long) < 0.1 &&
    rounds === (file.speed ? roundsADay(line.long, file.speed) : 0)
  );
}

const apart = (one: Offset, other: Offset) => Math.hypot(one[0] - other[0], one[1] - other[1]);

/** How far a place lies from a line. */
function awayFrom(line: readonly Offset[], [east, north]: Offset): number {
  return Math.min(
    ...line.slice(1).map((to, at) => {
      const [x, y] = line[at] as Offset;
      const [alongEast, alongNorth] = [to[0] - x, to[1] - y];
      const long = alongEast ** 2 + alongNorth ** 2 || 1;
      const share = Math.min(1, Math.max(0, ((east - x) * alongEast + (north - y) * alongNorth) / long));
      return Math.hypot(east - x - share * alongEast, north - y - share * alongNorth);
    }),
  );
}
