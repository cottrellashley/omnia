import { beforeEach, expect, test, vi } from 'vitest';
import type { Chip } from '../../engine/gpu/chip.ts';
import { type DrawPass, fixPasses, type Pass } from '../../engine/gpu/passes.ts';

/* Which passes a picture runs, and which instants each of them writes down. The chip is made up. */

beforeEach(() => {
  vi.stubGlobal('GPUBufferUsage', { QUERY_RESOLVE: 0, COPY_SRC: 0, COPY_DST: 0, MAP_READ: 0 });
  vi.stubGlobal('GPUMapMode', { READ: 1 });
  return () => vi.unstubAllGlobals();
});

/** A pass as it ran, and which instants of its picture it writes down when it starts and when it ends. */
type Ran = readonly [name: string, start: number | undefined, end: number | undefined];

/** Fixes some passes on a chip with a timer, and gives what runs in each picture. */
function runsOf(passes: Parameters<typeof fixPasses>[1]): () => Ran[] {
  let ran: Ran[] = [];
  // Each picture has instants of its own, because the chip may still be at the one before.
  const inPicture = (at: number | undefined) => (at === undefined ? at : at % (2 * passes.length));
  const begin = ({ label = '', timestampWrites: at }: GPURenderPassDescriptor) => {
    ran.push([label, inPicture(at?.beginningOfPassWriteIndex), inPicture(at?.endOfPassWriteIndex)]);
    return { end() {} };
  };
  const encoder = {
    beginRenderPass: begin,
    beginComputePass: begin,
    resolveQuerySet() {},
    copyBufferToBuffer() {},
    clearBuffer() {},
    finish() {},
  };
  const device = {
    createQuerySet: () => ({}),
    createBuffer: () => ({ mapAsync: () => new Promise(() => {}) }),
    createCommandEncoder: () => encoder,
    queue: { submit() {} },
  };
  const chip = {
    device,
    about: { hasTimer: true },
    sending: { carry() {} },
    drawing: (work: () => void) => work(),
  } as unknown as Chip;
  const draw = fixPasses(chip, passes, () => {});
  return () => {
    ran = [];
    draw({ createView: () => ({}) } as unknown as GPUTexture);
    return ran;
  };
}

const draws = (name: string, isNeeded?: () => boolean): DrawPass => {
  return { name, onto: () => ({ colorAttachments: [] }), draw() {}, ...(isNeeded && { isNeeded }) };
};
const works = (name: string): Pass => ({ name, work() {} });

test('a group runs its passes in their order, and is timed from the first that a picture needs to the last', () => {
  let needsLast = true;
  const group = [draws('far', () => false), works('sort'), draws('near'), draws('clear', () => needsLast)];
  const run = runsOf([draws('ground'), { name: 'samples', passes: () => group }, draws('finish')]);
  expect(run()).toEqual([
    ['ground', 0, 1],
    ['sort', 2, undefined],
    ['near', undefined, undefined],
    ['clear', undefined, 3],
    ['finish', 4, 5],
  ]);
  needsLast = false;
  expect(run()).toEqual([
    ['ground', 0, 1],
    ['sort', 2, undefined],
    ['near', undefined, 3],
    ['finish', 4, 5],
  ]);
});

test('what a picture does without writes nothing down, and takes no pass of the chip', () => {
  const run = runsOf([
    draws('shadows', () => false),
    draws('ground'),
    { ...works('sort'), isNeeded: () => false },
  ]);
  expect(run()).toEqual([['ground', 2, 3]]);
});

test('a group that is not built yet takes no time, and runs from the picture on that follows its building', () => {
  let group: Pass[] = [];
  const run = runsOf([draws('ground'), { name: 'samples', passes: () => group }]);
  expect(run()).toEqual([['ground', 0, 1]]);
  group = [draws('near')];
  expect(run()[1]).toEqual(['near', 2, 3]);
});

test('a group and a pass cannot have one name', () => {
  const group = { name: 'ground', passes: () => [] };
  expect(() => runsOf([draws('ground'), group])).toThrow('Two passes have one name: ground, ground.');
});
