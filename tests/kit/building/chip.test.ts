import { createHash } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import type { Style } from '../../../contract/buildings.ts';
import { axesOnGround, type Facing, TILT } from '../../../contract/tilt.ts';
import {
  type BuildingOnPage,
  BYTES_A_FACE,
  facesForChip,
  manyForChip,
} from '../../../kit/templates/building/chip.ts';
import { facesOf } from '../../../kit/templates/building/faces.ts';
import { type Placed, solidOf } from '../../../kit/templates/building/from-recipe.ts';
import { bytesOf, type Sight, solidAt } from '../../../kit/templates/building/packed.ts';
import type { Corner, Solid } from '../../../kit/templates/building/solid.ts';
import { SORTS_OF_FACE } from '../../../kit/templates/building/solid.ts';
import { randomBuildings, randomSight } from './forms.ts';

const facing: Facing = { heading: 30, tilt: TILT };
const { toward } = axesOnGround(facing);
const groundAt = ([east, north]: readonly [number, number]) => east / 20 + north / 30;

interface Entry {
  readonly placed: Placed;
  readonly sight: Sight;
}

function townOf(seed: bigint, count: number): Entry[] {
  return randomBuildings(seed, count).map(({ building, style }, at) => {
    const placed = solidOf(building, style, groundAt) as Placed;
    return { placed, sight: randomSight(BigInt(at), placed.solid) };
  });
}

function blockOf(town: readonly Entry[]): Uint8Array {
  return Buffer.concat(town.map(({ placed, sight }) => bytesOf(placed.solid, sight)));
}

/** What a page has of a town, read back from its bytes. */
function pageOf(town: readonly Entry[]): readonly BuildingOnPage[] {
  const block = blockOf(town);
  let at = 0;
  return town.map(({ placed: { place, ground } }, row) => {
    const { solid, sight, next } = solidAt(block, at);
    at = next;
    return { solid, sight, row, place: [...place, ground] };
  });
}

function drawn(town: readonly Entry[]) {
  const faces = facesForChip(pageOf(town), facing);
  const view = new DataView(faces.bytes.buffer);
  const rows = Array.from({ length: faces.bytes.length / BYTES_A_FACE }, (_, row) => {
    const at = row * BYTES_A_FACE;
    const corners = Array.from({ length: 4 }, (_, corner): Corner => {
      const far = (axis: number) => view.getInt16(at + 6 * corner + 2 * axis, true) / 32;
      return [far(0), far(1), far(2)];
    });
    const [sort, bays, one, two, from, to] = faces.bytes.subarray(at + 26, at + 32);
    const building = view.getUint16(at + 24, true);
    return { corners, building, sort: SORTS_OF_FACE[sort as number], bays, one, two, from, to };
  });
  return { ...faces, rows };
}

test('a steep roof keeps both slopes for the eye while it rises, without taking another face', () => {
  const outline = [
    [0, 0],
    [16, 0],
    [16, 10],
    [0, 10],
  ] as const;
  const style = { roof: { shape: 'gabled', pitch: 60 } } as const;
  const solid = solidOf({ outline, height: 10, roofHeight: 10, along: 90 }, style, () => 0)?.solid as Solid;
  const open = { look: 'seen', rise: 0, gap: 0 } as const;
  const building = {
    solid,
    sight: { walls: outline.map(() => open), roof: 255 },
    row: 0,
    place: [0, 0, 0],
  } as const;
  const look = { heading: 0, tilt: TILT };
  const fixed = facesForChip([building], look);
  const moving = facesForChip([{ ...building, changesHeight: true }], look);
  const slopes = ({ bytes, seen }: typeof fixed) => {
    const kinds = Array.from({ length: seen }, (_, at) => bytes[at * BYTES_A_FACE + 26]);
    return kinds.filter((kind) => kind === SORTS_OF_FACE.indexOf('slope')).length;
  };
  expect(slopes(fixed)).toBe(1);
  expect(slopes(moving)).toBe(2);
  expect(moving.bytes.length).toBe(fixed.bytes.length);
  expect(moving.seen + moving.onlyShadows).toBe(manyForChip(facesOf(solid), building.sight, look));
});

const town = townOf(8n, 300);
const all = drawn(town);

/** How near to the eye the middle of a face is. */
function nearness({ corners, building }: (typeof all.rows)[number]): number {
  const { place, ground } = (town[building] as Entry).placed;
  const middle = [0, 1, 2].map((axis) => {
    return corners.reduce((sum, corner) => sum + (corner[axis] as number) / 4, 0);
  });
  return [...place, ground].reduce((sum, far, axis) => {
    return sum + (far + (middle[axis] as number)) * (toward[axis] as number);
  }, 0);
}

/** The faces of a page in the three parts that they come in. `ChipFaces` tells which those are. */
function partsOf({ rows, seen, onRoofs }: ReturnType<typeof drawn>) {
  const ends = [0, onRoofs, seen, rows.length];
  return ends.slice(1).map((end, at) => rows.slice(ends[at], end));
}

function isOnRoof({ sort }: { readonly sort: string | undefined }): boolean {
  return sort === 'unit' || sort === 'tank';
}

/**
 * How far a face looks toward the eye, times twice its size, and less than 0 where it looks away from it. A page rounds each
 * corner to a step of 1/32 m. So a face that the eye sees from its edge may look either way there, and the more so the larger
 * it is.
 */
function looksThere(corners: readonly Corner[]): { readonly there: number; readonly off: number } {
  const [a, b, c, d = c] = corners as [Corner, Corner, Corner, Corner?];
  const [u, v] = [
    c.map((far, axis) => far - (a[axis] as number)),
    d.map((far, axis) => far - (b[axis] as number)),
  ];
  const [uX, uY, uZ, vX, vY, vZ] = [...u, ...v] as [number, number, number, number, number, number];
  const normal = [uY * vZ - uZ * vY, uZ * vX - uX * vZ, uX * vY - uY * vX];
  const there = normal.reduce((sum, far, axis) => sum + far * (toward[axis] as number), 0);
  return { there, off: (Math.sqrt(3) / 32) * (Math.hypot(...u) + Math.hypot(...v)) };
}

describe('the faces of a page for the chip', () => {
  test('begin with what stands on roofs, and each part goes from the nearest to the furthest', () => {
    const parts = partsOf(all);
    expect(parts.map(({ length }) => length).filter((length) => length < 100)).toEqual([]);
    expect(all.rows.length).toBe(all.seen + all.onlyShadows);
    for (const [at, rows] of parts.entries()) {
      expect(new Set(rows.map(isOnRoof))).toEqual(new Set([at === 0]));
      const near = rows.map(nearness);
      // The corners are rounded to steps, so two that all but tie may stand the other way round.
      for (const [at, one] of near.slice(1).entries()) expect(one).toBeLessThan((near[at] as number) + 0.1);
    }
  });

  test('that are seen look toward the eye', () => {
    const [onRoofs = [], others = []] = partsOf(all);
    for (const { corners } of [...onRoofs, ...others]) {
      const { there, off } = looksThere(corners);
      expect(there).toBeGreaterThanOrEqual(-off);
    }
  });

  test('tell how high the walls end under what stands on a roof', () => {
    const [onRoofs = []] = partsOf(all);
    for (const { building, from, to, corners } of onRoofs) {
      const { height, roof } = (town[building] as Entry).placed.solid;
      expect(((from as number) + 256 * (to as number)) / 32).toBe(height);
      for (const [, , up] of corners) expect(up).toBeGreaterThanOrEqual(height - roof.rim);
    }
  });

  test('tell where a low rim is painted on a flat roof, and how high that is', () => {
    let count = 0;
    for (const { building, sort, from, to } of all.rows) {
      if (sort !== 'deck') continue;
      const { rim } = (town[building] as Entry).placed.solid.roof;
      const isPainted = rim > 0 && to !== 0;
      if (isPainted) expect((to as number) / 32).toBe(rim);
      else expect([from, to]).toEqual([0, 0]);
      count += Number(isPainted);
    }
    expect(count).toBeGreaterThan(20);
  });

  test('are all there, but for roofs and the sides of what stands on them that nobody sees', () => {
    const isRoof = ({ sort }: { readonly sort: string | undefined }) => sort === 'deck' || sort === 'rim';
    for (const [at, { placed, sight }] of town.entries()) {
      const own = all.rows.filter(({ building }) => building === at);
      const faces = facesOf(placed.solid);
      expect(manyForChip(faces, sight, facing)).toBe(own.length);
      const isWall = (face: { readonly sort: string | undefined }) => !isRoof(face) && !isOnRoof(face);
      expect(own.filter(isWall).length).toBe(faces.filter(isWall).length);
      const isSeen = sight.roof !== undefined;
      const small = faces.filter((face) => isSeen && isOnRoof(face) && looksThere(face.corners).there > 0);
      expect(own.filter(isOnRoof).length).toBe(small.length);
      const [roofs, kept] = [faces.filter(isRoof), own.filter(isRoof)];
      if (isSeen) expect(kept.length).toBeGreaterThan(roofs.length === 0 ? -1 : 0);
      else expect(kept).toEqual([]);
    }
    expect(pageOf(town).map(({ solid }) => solid)).toEqual(town.map(({ placed }) => placed.solid));
  });

  test('tell what each wall sees of the sky, and how many bays it has', () => {
    let count = 0;
    const [onRoofs = [], others = []] = partsOf(all);
    for (const { building, sort, one, two, bays, from, to, corners } of [...onRoofs, ...others]) {
      const { placed, sight } = town[building] as Entry;
      if (sort !== 'wall' && sort !== 'bare wall') {
        expect([one, two]).toEqual([sight.roof, 0]);
        continue;
      }
      expect(sight.walls.some(({ rise, gap }) => rise === one && gap === two)).toBe(true);
      expect(from).toBeLessThanOrEqual(to as number);
      if (sort === 'bare wall') expect(bays).toBe(0);
      else {
        const [a, b] = corners as [Corner, Corner];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const share = ((to as number) - (from as number)) / 255;
        // Pieces of an edge that are too short say little of how long the whole edge is.
        if (share > 0.3)
          expect(Math.abs(length / share / placed.solid.bay - (bays as number))).toBeLessThan(0.7);
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(100);
  });

  test('begin to throw only shadows where the one angle never sees them', () => {
    const style: Style = {
      name: 'any',
      walls: 'glass',
      roof: { shape: 'flat', look: 'tar' },
      floor: 3,
      bay: 2,
    };
    const outline = [
      [-6, -4],
      [6, -4],
      [6, 4],
      [-6, 4],
    ] as const;
    const placed = solidOf({ outline, height: 9 }, style, () => 0) as Placed;
    const seen = { look: 'seen', rise: 10, gap: 20 } as const;
    const bare = { ...seen, look: 'bare' } as const;
    const unseen = { look: 'unseen', rise: 0, gap: 0 } as const;
    const faces = (walls: Sight['walls'], roof?: number) => {
      const { rows, seen, onlyShadows } = drawn([
        { placed, sight: { walls, ...(roof !== undefined && { roof }) } },
      ]);
      return { sorts: rows.map(({ sort }) => sort), seen, onlyShadows };
    };
    // Whoever looks along 30 degrees from north toward east sees the walls to the south and to the west.
    expect(faces([seen, seen, seen, seen], 255)).toMatchObject({ seen: 3, onlyShadows: 2 });
    expect(faces([unseen, seen, seen, seen], 255)).toMatchObject({ seen: 2, onlyShadows: 3 });
    expect(faces([unseen, seen, seen, bare])).toMatchObject({ seen: 1, onlyShadows: 3 });
    expect(faces([unseen, seen, seen, bare]).sorts[0]).toBe('bare wall');
  });

  test('take under 50 bytes for a building of up to six corners, on average', () => {
    const usual = town.filter(
      ({ placed: { solid } }) => solid.plan.outline.length < 7 && solid.plan.yards.length === 0,
    );
    const mean = blockOf(usual).length / usual.length;
    expect(mean).toBeLessThan(50);
  });
});

/*
 * What every machine has to come to. If this file changes on another processor, a sum somewhere is not the same on every
 * machine, and the cook and the visitor would no longer speak of the same faces.
 */
test('are the same whole numbers on every machine', async () => {
  const few = townOf(9n, 12);
  const lines = [
    ...drawn(few).bytes.reduce((rows: number[][], byte, at) => {
      if (at % BYTES_A_FACE === 0) rows.push([]);
      rows.at(-1)?.push(byte);
      return rows;
    }, []),
  ].map((row) => Buffer.from(row).toString('hex'));
  const solids = few.map(({ placed, sight }) => Buffer.from(bytesOf(placed.solid, sight)).toString('hex'));
  const many = townOf(10n, 1000);
  const sum = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
  const text = [
    'A thousand buildings, as bytes and as faces:',
    sum(blockOf(many)),
    sum(drawn(many).bytes),
    'Twelve buildings, one a line:',
    ...solids,
    'Their faces, one a line:',
    ...lines,
  ];
  await expect(`${text.join('\n')}\n`).toMatchFileSnapshot('./same-everywhere.txt');
});

/** A solid with everything off, to see that nothing is made of nothing. */
test('of an empty page are none', () => {
  const { bytes, seen, onlyShadows } = facesForChip([], facing);
  expect([bytes.length, seen, onlyShadows]).toEqual([0, 0, 0]);
});
