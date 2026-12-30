import { EYE } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { WorkPass } from '../../gpu/passes.ts';
import { type BufferPool, makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { Plan } from '../../plan/plan.ts';
import { FULL, NEAREST, ROOM, THINNEST, TOGETHER } from '../../plan/space.ts';
import countedCode from './counted.wgsl?raw';
import { LAID, LastLayout, Laying } from './laying.ts';
import type { Lens } from './lens.ts';
import { type CataloguesHeld, Listed } from './listed.ts';
import membersCode from './members.wgsl?raw';
import { ARMS, GRID, POINTS } from './pieces.ts';
import { POINT_BYTES } from './points.ts';

/**
 * The chip lays out the members of the swarms and catalogue. Their positions and light can stay on it while
 * the ground loads or a surface changes, provided every input to that calculation remains identical.
 */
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
  /** Takes in the swarms of a plan, and its catalogue. */
  take(
    plan: Pick<Plan, 'strewn' | 'catalogue' | 'width'>,
    held: CataloguesHeld,
    lens: Lens,
    eye: Float32Array,
  ): void;
}

/** The first of the bodies in the list of points. */
export const FIRST_BODY = LAID.eighths * TOGETHER;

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
        constants: { THINNEST, NEAREST, FULL },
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
  const [laying, listed] = [new Laying(), new Listed()];
  const numbers = {
    swarms: pool('swarms', laying.swarms.bytes.byteLength),
    bands: pool('bands of swarms', laying.bands.bytes.byteLength),
    cells: pool('cells of swarms', laying.cells.bytes.byteLength),
    eighths: pool('eighths of cells', laying.eighths.bytes.byteLength),
  };
  const points = pool('points of light', (FIRST_BODY + ROOM.bodies) * POINT_BYTES);
  const seenIn = pool('points in each eighth', LAID.eighths * 4);
  const before = pool('points before each eighth', LAID.eighths * 4);
  const lights = pool('lights of a catalogue', listed.bytes);
  const squares = pool('squares to draw', 16, STORAGE | INDIRECT);

  const reading = (pipeline: GPUComputePipeline, all: readonly GPUBufferBinding[]) => {
    return device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: all.map((resource, binding) => ({ binding, resource })),
    });
  };
  const { swarms, bands, cells, eighths } = numbers;
  const laidOut = [swarms, bands, cells, eighths, points, seenIn, lights].map((pool) => pool.at(0));
  const layingOutReads = reading(layingOut, [sight, ...laidOut]);
  const countingReads = reading(counting, [seenIn.at(0), before.at(0), squares.at(0), lens]);
  const last = new LastLayout();
  let needed = false;

  return {
    points,
    before,
    squares,
    get eighths() {
      return laying.count.eighths;
    },
    take({ strewn, catalogue, width }, held, lens, eye) {
      const found = catalogue && held.catalogue(catalogue.page);
      const anew = found && listed.take(catalogue.page, found);
      if (anew) lights.write(0, anew);
      laying.take(strewn, width, lens, found && catalogue);
      needed = last.changed(laying, eye, !!anew);
      if (!needed) return;
      const { written } = laying;
      for (const name of Object.keys(numbers) as (keyof typeof numbers)[]) {
        if (written[name].byteLength > 0) numbers[name].write(0, written[name]);
      }
    },
    pass: {
      name: 'members laid out',
      isNeeded: () => needed && laying.count.eighths > 0,
      work(pass) {
        pass.setPipeline(layingOut);
        pass.setBindGroup(0, layingOutReads);
        pass.dispatchWorkgroups(laying.count.eighths);
        pass.setPipeline(counting);
        pass.setBindGroup(0, countingReads);
        pass.dispatchWorkgroups(1);
        last.drawn();
      },
    },
  };
}
