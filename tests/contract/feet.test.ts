import { expect, test } from 'vitest';
import { cornersOf, type Foot, foot } from '../../contract/feet.ts';
import { areaOf, crossingIn } from '../../contract/footprints.ts';
import type { Offset } from '../../contract/plane.ts';
import { read } from '../../contract/reading.ts';
import { randomWholes } from '../random.ts';

const FOOT: Foot = { at: [0, 0], across: [6, 4], facing: 0, corners: 4, folds: 0 };

/** A place as its foot sees it: so far to the right of somebody who looks out at its front, and so far ahead of them. */
function asSeenFrom({ at, facing }: Foot, [east, north]: Offset): Offset {
  const turn = (facing * Math.PI) / 180;
  const [x, y] = [east - at[0], north - at[1]];
  return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
}

test('a foot of four corners is a box, as wide and as deep as it is told, and it looks where it is told to', () => {
  // Its front looks north, so the first corner is the one to the right of that.
  expect(rounded(cornersOf(FOOT))).toEqual([
    [3, 2],
    [3, -2],
    [-3, -2],
    [-3, 2],
  ]);
  // It looks east, and stands somewhere else.
  expect(rounded(cornersOf({ ...FOOT, at: [100, 50], facing: 90 }))).toEqual([
    [102, 47],
    [98, 47],
    [98, 53],
    [102, 53],
  ]);
});

test('a round foot has its corners on an oval, and is as deep from front to back as it is told', () => {
  const random = randomWholes(1600n);
  for (let round = 0; round < 300; round += 1) {
    const corners = random(3, 65);
    const across: Offset = [random(1, 400) / 10, random(1, 400) / 10];
    const foot = {
      at: [random(-900, 900), random(-900, 900)],
      across,
      facing: random(0, 360),
      corners,
      folds: 0,
    } as const;
    const seen = cornersOf(foot).map((corner) => asSeenFrom(foot, corner));
    expect(seen).toHaveLength(corners);
    // From one corner of the oval to the middle it is as far as from any other, once it is pressed to a circle.
    const far = seen.map(([right, ahead]) => Math.hypot(right / across[0], ahead / across[1]));
    for (const each of far) expect(each).toBeCloseTo(0.5 / Math.cos(Math.PI / corners), 9);
    // Its first and its last corner are the two ends of its front edge.
    const [first, last] = [seen[0], seen.at(-1)] as [Offset, Offset];
    expect(first[1]).toBeCloseTo(across[1] / 2, 9);
    expect(last[1]).toBeCloseTo(across[1] / 2, 9);
    expect(first[0]).toBeCloseTo(-last[0], 9);
    expect(crossingIn(cornersOf(foot))).toBeUndefined();
  }
});

test('every other corner of a folded foot lies nearer to the middle, by the share that is told', () => {
  const smooth = { ...FOOT, across: [8, 8], corners: 24 } as const;
  const folded = { ...smooth, folds: 0.25 };
  const far = (foot: Foot) => cornersOf(foot).map(([east, north]) => Math.hypot(east, north));
  const [whole, drawnIn] = [far(smooth), far(folded)];
  for (const [at, each] of drawnIn.entries()) {
    expect(each / (whole[at] as number)).toBeCloseTo(at % 2 === 0 ? 1 : 0.75, 12);
  }
  // The area of a star is that of the smooth one, times the share of its inner corners.
  expect(areaOf(cornersOf(folded)) / areaOf(cornersOf(smooth))).toBeCloseTo(0.75, 12);
});

test('a recipe gives a foot by its middle and its width, and all else has a usual value', () => {
  const told = (value: unknown) => read(foot, value);
  expect(told({ at: [3, 4], across: 7 }).value).toEqual({
    at: [3, 4],
    across: [7, 7],
    facing: 0,
    corners: 4,
    folds: 0,
  });
  expect(told({ at: [3, 4], across: [7, 2], facing: 30, corners: 12, folds: 0.1 }).value).toEqual({
    at: [3, 4],
    across: [7, 2],
    facing: 30,
    corners: 12,
    folds: 0.1,
  });
});

function rounded(corners: readonly Offset[]): number[][] {
  return corners.map((corner) => corner.map((far) => Math.round(far * 1e6) / 1e6 + 0));
}
