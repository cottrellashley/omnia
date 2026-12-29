import { expect, test } from 'vitest';
import { NO_MODEL, STAY_BYTES, STAYS_A_PAGE } from '../../../contract/lives.ts';
import { TILT } from '../../../contract/tilt.ts';
import { bytesOfBridge } from '../../../kit/templates/bridge/packed.ts';
import { BYTES_A_FACE } from '../../../kit/templates/building/chip.ts';
import { bytesOf } from '../../../kit/templates/building/packed.ts';
import { BYTES_A_SOLID, buildingsForChip } from '../../../kit/templates/building/page.ts';
import { bytesOfCover } from '../../../kit/templates/cover/packed.ts';
import { bytesOfTrees } from '../../../kit/templates/crowd/packed.ts';
import { randomWholes } from '../../random.ts';
import { someBridge } from '../bridge/some.ts';
import { randomSight, randomSolids } from './forms.ts';

const cover = bytesOfCover(
  {
    line: [
      [0, 0],
      [6, 8],
    ],
    width: 2,
  },
  1,
);
const trees = bytesOfTrees([{ at: [1, 1], up: 0, high: 8, wide: 3 }]);
const bridge = bytesOfBridge(someBridge(randomWholes(59n)));
const [house] = randomSolids(57n, 1).map((solid) => bytesOf(solid, randomSight(58n, solid)));

function pageOf(rows: readonly (Uint8Array | undefined)[]) {
  const table = new Uint8Array(rows.length * STAY_BYTES);
  for (const [at, shape] of rows.entries()) table[at * STAY_BYTES + 7] = shape ? NO_MODEL : 0;
  const shapes = new Uint8Array(rows.flatMap((shape) => [...(shape ?? [])]));
  return buildingsForChip({ table, shapes }, { heading: 0, tilt: TILT });
}

test('a full page of cover, trees or copies sends no rows for buildings', () => {
  for (const shape of [cover, trees, undefined]) {
    const page = pageOf(Array.from({ length: STAYS_A_PAGE }, () => shape));
    expect(page.solids.buffer.byteLength).toBe(0);
    expect(page.many).toBe(0);
  }
});

test('every face still points at its own row when the unused end of a mixed page is left out', () => {
  for (const [first, last] of [
    [house, bridge],
    [bridge, house],
  ]) {
    const { faces, solids } = pageOf([cover, first, trees, undefined, last, cover, trees, undefined]);
    expect(solids.buffer.byteLength).toBe(5 * BYTES_A_SOLID);
    const references = new Set<number>();
    const view = new DataView(faces.buffer, faces.byteOffset, faces.byteLength);
    for (let at = 0; at < faces.byteLength; at += BYTES_A_FACE) references.add(view.getUint16(at + 24, true));
    expect(references).toEqual(new Set([1, 4]));
    for (const [row, shape] of [
      [1, first],
      [4, last],
    ] as const) {
      expect(solids.slice(row * BYTES_A_SOLID, (row + 1) * BYTES_A_SOLID)).toEqual(pageOf([shape]).solids);
    }
  }
});
