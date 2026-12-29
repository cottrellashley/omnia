import { EYE } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { WorkPass } from '../../gpu/passes.ts';
import { type BufferPool, makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { Strewn } from '../../plan/plan.ts';
import { FULL, NEAREST, ROOM, THINNEST, TOGETHER } from '../../plan/space.ts';
import countedCode from './counted.wgsl?raw';
import { Laying } from './laying.ts';
import type { Lens } from './lens.ts';
import membersCode from './members.wgsl?raw';
import { ARMS, GRID, POINTS } from './pieces.ts';
import { POINT_BYTES } from './points.ts';

/** The members of all swarms, laid out by the chip for each picture. Nothing of them is kept from one to the next. */
export interface Members {
  /** The points of a picture. Those of the members stand in their own part, and the bodies behind all of them. */
  readonly points: BufferPool;
  /** How many members come before those of each eighth of a cell, for whoever looks for one by its number. */
  readonly before: BufferPool;
  /** What a draw of all members at once is told. */
  readonly squares: BufferPool;
  readonly pass: WorkPass;
  /** How many eighths of cells the last plan names. */
  readonly eighths: number;
  /** Takes in the swarms of a plan. `width` is that of the view in metres. */
  take(strewn: readonly Strewn[], width: number, lens: Lens): void;
}

/** The first of the bodies in the list of points. */
export const FIRST_BODY = ROOM.eighths * TOGETHER;

/** Builds what lays members out. `lens` says how many eighths there are, as `points.wgsl` tells. */
export async function buildMembers(
  chip: Chip,
  sight: GPUBufferBinding,
  lens: GPUBufferBinding,
): Promise<Members> {
  const { device } = chip;
  const [layingOut, counting] = (await Promise.all(
    [
      {
        name: 'members',
        code: membersCode,
        pieces: [EYE, POINTS, ARMS, GRID],
        constants: { THINNEST, NEAREST, FULL_OF_STAR: FULL.star, FULL_IN_WEB: FULL.inWeb },
      },
      { name: 'counted', code: countedCode, pieces: [POINTS], constants: {} },
    ].map(async ({ name, code, pieces, constants }) => {
      const module = await buildShader(chip, `engine/stages/space/${name}.wgsl`, code, ...pieces);
      const compute = { module, constants };
      return await device.createComputePipelineAsync({ label: name, layout: 'auto', compute });
    }),
  )) as [GPUComputePipeline, GPUComputePipeline];

  const { STORAGE, INDIRECT } = GPUBufferUsage;
  const pool = (name: string, bytes: number, usage: GPUBufferUsageFlags = STORAGE) => {
    return makeBufferPool(chip, name, { slots: 1, bytes, usage });
  };
  const laying = new Laying();
  const numbers = {
    swarms: pool('swarms', laying.swarms.bytes.byteLength),
    bands: pool('bands of swarms', laying.bands.bytes.byteLength),
    cells: pool('cells of swarms', laying.cells.bytes.byteLength),
    eighths: pool('eighths of cells', laying.eighths.bytes.byteLength),
  };
  const points = pool('points of light', (FIRST_BODY + ROOM.bodies) * POINT_BYTES);
  const seenIn = pool('points in each eighth', ROOM.eighths * 4);
  const before = pool('points before each eighth', ROOM.eighths * 4);
  const squares = pool('squares to draw', 16, STORAGE | INDIRECT);

  const reading = (pipeline: GPUComputePipeline, all: readonly GPUBufferBinding[]) => {
    return device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: all.map((resource, binding) => ({ binding, resource })),
    });
  };
  const { swarms, bands, cells, eighths } = numbers;
  const laidOut = [swarms, bands, cells, eighths, points, seenIn].map((pool) => pool.at(0));
  const layingOutReads = reading(layingOut, [sight, ...laidOut]);
  const countingReads = reading(counting, [seenIn.at(0), before.at(0), squares.at(0), lens]);

  return {
    points,
    before,
    squares,
    get eighths() {
      return laying.count.eighths;
    },
    take(strewn, width, lens) {
      laying.take(strewn, width, lens);
      const { written } = laying;
      for (const name of Object.keys(numbers) as (keyof typeof numbers)[]) {
        if (written[name].byteLength > 0) numbers[name].write(0, written[name]);
      }
    },
    pass: {
      name: 'members laid out',
      isNeeded: () => laying.count.eighths > 0,
      work(pass) {
        pass.setPipeline(layingOut);
        pass.setBindGroup(0, layingOutReads);
        pass.dispatchWorkgroups(laying.count.eighths);
        pass.setPipeline(counting);
        pass.setBindGroup(0, countingReads);
        pass.dispatchWorkgroups(1);
      },
    },
  };
}
