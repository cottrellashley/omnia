import { createHash } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import type { Style } from '../../../contract/buildings.ts';
import { axesOnGround, type Facing, TILT } from '../../../contract/tilt.ts';
import { type BuildingOnPage, BYTES_A_FACE, facesForChip } from '../../../kit/templates/building/chip.ts';
import { facesOf } from '../../../kit/templates/building/faces.ts';
import { type Placed, solidOf } from '../../../kit/templates/building/from-recipe.ts';
import { bytesOf, type Sight, solidAt } from '../../../kit/templates/building/packed.ts';
import type { Corner } from '../../../kit/templates/building/solid.ts';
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

/** The faces of a page in the four parts that they come in. `ChipFaces` tells which those are. */
function partsOf({ rows, seen, onRoofs }: ReturnType<typeof drawn>) {
  const hidden = onRoofs.all - onRoofs.seen;
  const ends = [0, hidden, onRoofs.all, hidden + seen, rows.length];
  return ends.slice(1).map((end, at) => rows.slice(ends[at], end));
}

describe('the faces of a page for the chip', () => {
  test('begin with what stands on roofs, and each part goes from the nearest to the furthest', () => {
    const parts = partsOf(all);
    expect(parts.map(({ length }) => length).filter((length) => length < 100)).toEqual([]);
    expect(all.rows.length).toBe(all.seen + all.onlyShadows);
    for (const [at, rows] of parts.entries()) {
      const areOnRoofs = rows.map(({ sort }) => sort === 'unit' || sort === 'tank');
      expect(new Set(areOnRoofs)).toEqual(new Set([at < 2]));
      const near = rows.map(nearness);
      // The corners are rounded to steps, so two that all but tie may stand the other way round.
      for (const [at, one] of near.slice(1).entries()) expect(one).toBeLessThan((near[at] as number) + 0.1);
    }
  });

  test('that are seen look toward the eye', () => {
    const [hidden, onRoofs, others] = partsOf(all);
    /**
     * How far a face looks toward the eye, times twice its size. Each corner is rounded to a step of 1/32 m. So a face that the
     * eye sees from its edge may look either way, and the more so the larger it is.
     */
    const looksThere = ({ corners }: (typeof all.rows)[number]) => {
      const [a, b, c, d] = corners as [Corner, Corner, Corner, Corner];
      const [u, v] = [
        c.map((far, axis) => far - (a[axis] as number)),
        d.map((far, axis) => far - (b[axis] as number)),
      ];
      const [uX, uY, uZ, vX, vY, vZ] = [...u, ...v] as [number, number, number, number, number, number];
      const normal = [uY * vZ - uZ * vY, uZ * vX - uX * vZ, uX * vY - uY * vX];
      const there = normal.reduce((sum, far, axis) => sum + far * (toward[axis] as number), 0);
      return { there, off: (Math.sqrt(3) / 32) * (Math.hypot(...u) + Math.hypot(...v)) };
    };
    for (const row of [...(onRoofs ?? []), ...(others ?? [])]) {
      const { there, off } = looksThere(row);
      expect(there).toBeGreaterThanOrEqual(-off);
    }
    const own = (hidden ?? []).filter(({ building }) => (town[building] as Entry).sight.roof !== undefined);
    expect(own.length).toBeGreaterThan(100);
    for (const row of own) {
      const { there, off } = looksThere(row);
      expect(there).toBeLessThanOrEqual(off);
    }
  });

  test('tell how high the walls end under what stands on a roof', () => {
    const [hidden, onRoofs] = partsOf(all);
    for (const { building, from, to, corners } of [...(hidden ?? []), ...(onRoofs ?? [])]) {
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

  test('are all there, but for the roofs that nobody sees', () => {
    for (const [at, { placed, sight }] of town.entries()) {
      const own = all.rows.filter(({ building }) => building === at);
      const faces = facesOf(placed.solid);
      const roofs = faces.filter(({ sort }) => sort === 'deck' || sort === 'rim');
      const kept = own.filter(({ sort }) => sort === 'deck' || sort === 'rim');
      expect(own.length - kept.length).toBe(faces.length - roofs.length);
      if (sight.roof === undefined) expect(kept).toEqual([]);
      else expect(kept.length).toBeGreaterThan(roofs.length === 0 ? -1 : 0);
    }
    expect(pageOf(town).map(({ solid }) => solid)).toEqual(town.map(({ placed }) => placed.solid));
  });

  test('tell what each wall sees of the sky, and how many bays it has', () => {
    let count = 0;
    const [, onRoofs = [], others = []] = partsOf(all);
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
