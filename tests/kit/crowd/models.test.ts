import { describe, expect, test } from 'vitest';
import { CROWDS, isStreetLamp, type SortOfCrowd } from '../../../kit/looks/crowds.ts';
import { KINDS } from '../../../kit/templates/crowd/kinds.ts';
import { ABOUT_A_SORT, modelsForChip } from '../../../kit/templates/crowd/models.ts';

/*
 * The shapes that the chip gets for all that goes along a line. They are read back here straight from the words above the
 * code that writes them.
 */

const BYTES_A_ROW = 16;
const ROWS_A_FACE = 3;
const { rows, most } = await modelsForChip(async () => {});
const view = new DataView(rows.buffer, rows.byteOffset, rows.byteLength);
const word = (row: number, at: number) => view.getUint32(row * BYTES_A_ROW + 4 * at, true);
const length = (row: number, at: number) => view.getFloat32(row * BYTES_A_ROW + 4 * at, true);

type Corner = readonly [right: number, ahead: number, up: number];
type Reach = readonly [least: number, most: number];

/** What a face shows that gives white light by night, by its place in the list of the models. */
const WHITE_LAMP = 3;

/** The four corners of a face, in metres. */
function cornersOf(row: number): readonly Corner[] {
  const at = (which: number) => view.getInt16(row * BYTES_A_ROW + 2 * which, true) / 256;
  return [0, 3, 6, 9].map((first): Corner => [at(first), at(first + 1), at(first + 2)]);
}

/** Which way the shape looks at each corner of a face. */
function waysOf(row: number): readonly Corner[] {
  const at = (which: number) => view.getInt8((row + 2) * BYTES_A_ROW + which) / 127;
  return [0, 3, 6, 9].map((first): Corner => [at(first), at(first + 1), at(first + 2)]);
}

const less = (one: Corner, other: Corner): Corner => {
  return [one[0] - other[0], one[1] - other[1], one[2] - other[2]];
};
const dot = (one: Corner, other: Corner) => one[0] * other[0] + one[1] * other[1] + one[2] * other[2];

/** Which way a face looks: outward, where its corners go leftward round it. It is as long as twice its area. */
function outOf([one, two, three, four]: readonly Corner[]): Corner {
  const [[ax, ay, az], [bx, by, bz]] = [
    less(three as Corner, one as Corner),
    less(four as Corner, two as Corner),
  ];
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

const sorts = CROWDS.map((sort: SortOfCrowd, look) => ({
  ...sort,
  look,
  first: look * (ABOUT_A_SORT + KINDS),
}));
const goers = sorts.filter(({ measures }) => measures !== 'its own');

/** Every shape of a sort, with how many times as high as that it is drawn. The rows of its faces come with it. */
function shapesOf(first: number): { far: 0 | 1 | 2; high: number; faces: readonly number[] }[] {
  return Array.from({ length: KINDS }, (_, kind) => first + ABOUT_A_SORT + kind).flatMap((row) => {
    return ([0, 1, 2] as const).map((far) => {
      const [begins, many] = [word(row, far) % 2 ** 20, Math.floor(word(row, far) / 2 ** 20)];
      const faces = Array.from({ length: many }, (_, at) => begins + ROWS_A_FACE * at);
      return { far, high: 1 + Math.floor(word(row, 3) / 2 ** 24) / 256, faces };
    });
  });
}

test('there is room for every sort, and trees have no shape here', () => {
  expect(sorts.length).toBeLessThanOrEqual(64);
  for (const { look, measures } of sorts) {
    expect(most[look]?.every((many) => many === 0)).toBe(measures === 'its own');
  }
});

test('nobody leaves foam and throws light, because the chip counts one of the two for each', () => {
  expect(sorts.filter(({ foam, light }) => foam && light)).toEqual([]);
  expect(sorts.filter(({ look }) => isStreetLamp(look)).map(({ name }) => name)).toEqual([
    'lamp',
    'gas lamp',
  ]);
});

describe.each(goers)('$name', ({ look, first, measures, foam, light }) => {
  const shapes = shapesOf(first);
  const [long, wide, high] = measures as readonly [number, number, number];

  test('is told with its measures, and with how strongly it stirs up the water', () => {
    const told = [0, 1, 2, 3].map((at) => length(first, at));
    for (const [at, one] of [long, wide, high, foam ?? 0].entries()) expect(told[at]).toBeCloseTo(one, 5);
  });

  test('is told with the light that it throws, from where its lamp is', () => {
    const [right, ahead, up, beam] = [0, 1, 2, 3].map((at) => length(first + 1, at)) as [
      number,
      number,
      number,
      number,
    ];
    if (!light) {
      expect([right, ahead, up, beam]).toEqual([0, 0, 0, 0]);
      return;
    }
    for (const [at, part] of light.lamp.entries()) expect([right, ahead, up][at]).toBeCloseTo(part, 5);
    expect(beam).toBe(light.beam ?? 0);
    // Close by, one of its lamps shows there: a face that is white by night, and none that is red.
    const shown = shapes.filter(({ far }) => far === 0).flatMap(({ faces }) => faces);
    const white = shown.filter((row) => Math.floor(word(row + 1, 2) / 2 ** 24) === WHITE_LAMP);
    const corners = white.flatMap(cornersOf);
    const nearest = Math.min(...corners.map((corner) => Math.hypot(corner[1] - ahead, corner[2] - up)));
    expect(nearest).toBeLessThan(0.5);
    const middle = corners.reduce((sum, corner) => sum + corner[0], 0) / corners.length;
    expect(Math.abs(middle - right)).toBeLessThan(0.3);
  });

  test('has faces for each kind from every distance, and no more of them than are drawn', () => {
    for (const { far, faces } of shapes) {
      expect(faces.length).toBeGreaterThan(0);
      expect(faces.length).toBeLessThanOrEqual(most[look]?.[far] ?? 0);
      expect(((faces.at(-1) as number) + ROWS_A_FACE) * BYTES_A_ROW).toBeLessThanOrEqual(rows.byteLength);
    }
  });

  test('has fewer faces the further off it is', () => {
    const [close = 0, street = 0, afar = 0] = most[look] ?? [];
    expect(street).toBeLessThanOrEqual(close);
    expect(afar).toBeLessThanOrEqual(street);
  });

  test('is made of flat faces that nobody sees from behind', () => {
    for (const row of new Set(shapes.flatMap(({ faces }) => faces))) {
      const corners = cornersOf(row);
      const out = outOf(corners);
      const area = Math.hypot(...out);
      expect(area).toBeGreaterThan(0);
      // Each corner lies on the plane of the others, but for the steps of 1/256 m that it is told in.
      for (const corner of corners) {
        expect(Math.abs(dot(less(corner, corners[0] as Corner), out)) / area).toBeLessThan(0.02);
      }
      // The eye looks down, so it never sees an underside, and none is drawn in vain.
      expect(out[2] / area).toBeGreaterThan(-0.75);
      // What is round is lit as if it had no faces. It still looks out of each of them.
      for (const way of waysOf(row)) {
        expect(Math.hypot(...way)).toBeCloseTo(1, 1);
        expect(dot(way, out) / area).toBeGreaterThan(0);
      }
    }
  });

  test('stands on the ground or a little deep in the water, and fills its measures from every distance', () => {
    // Some of the cars are buses. A shape counts for the first sort that has it.
    const others = goers.filter((other) => other.look < look).flatMap((other) => shapesOf(other.first));
    const borrowed = new Set(others.map(({ faces }) => faces[0]));
    for (const { high: times, faces } of shapes.filter(({ faces }) => !borrowed.has(faces[0]))) {
      const corners = faces.flatMap(cornersOf);
      const reach = (axis: 0 | 1 | 2): Reach => {
        const along = corners.map((corner) => corner[axis]);
        return [Math.min(...along), Math.max(...along)];
      };
      const [across, ahead, up] = [reach(0), reach(1), reach(2)];
      expect(up[0]).toBeGreaterThan(foam === undefined ? -0.1 : -1);
      expect(up[0]).toBeLessThan(0.35);
      const measured = [
        [ahead[1] - ahead[0], long],
        [across[1] - across[0], wide],
        [times * up[1], high],
      ] as const;
      for (const [is, told] of measured) {
        expect(is).toBeGreaterThan(0.5 * told);
        expect(is).toBeLessThan(1.6 * told);
      }
    }
  });
});
