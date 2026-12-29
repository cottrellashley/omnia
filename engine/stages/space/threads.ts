import type { Chip } from '../../gpu/chip.ts';
import { makeBakedCube, makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import { GRID } from './pieces.ts';
import threadsCode from './threads.wgsl?raw';

/** Each cube has so many pixels each way, which is 16 for an empty place. They are worked out in so many pieces. */
export const THREADS = { side: 128, pieces: 128 } as const;

/** A piece is all of the cube across, a quarter of it up, and 4 pixels deep. The shader works out 4 pixels each way together. */
const PIECE = { up: 4, groups: [THREADS.side / 4, THREADS.side / 16, 1] } as const;

/** Where the threads of the grid lie that all webs are parts of, and where its knots do. `threads.wgsl` says how. */
export type Cubes = readonly [threads: GPUTextureView, knots: GPUTextureView];

export interface Threads {
  /** There are none until all of their pieces are worked out. */
  readonly cubes: Cubes | undefined;
  /** Works out so many more of the pieces, as far as any are left. */
  further(pieces: number): void;
}

/**
 * Builds what works the threads out. All of it together would hold a picture up, so whoever draws asks for a few pieces at a
 * time. The cubes take room on the chip, and they are made with the first of them.
 */
export async function buildThreads(chip: Chip): Promise<Threads> {
  const { device } = chip;
  const label = 'threads of a web';
  const module = await buildShader(chip, 'engine/stages/space/threads.wgsl', threadsCode, GRID);
  const pipeline = await device.createComputePipelineAsync({ label, layout: 'auto', compute: { module } });
  const turn = makeBufferPool(chip, 'piece of the threads', {
    slots: 1,
    bytes: 16,
    usage: GPUBufferUsage.UNIFORM,
  });
  const begin = () => {
    const cubes = [label, 'knots of a web'].map((name) => {
      return makeBakedCube(chip, name, { side: THREADS.side, format: 'rgba8snorm' }).createView();
    }) as [GPUTextureView, GPUTextureView];
    const layout = pipeline.getBindGroupLayout(0);
    const entries = [...cubes, turn.at(0)].map((resource, binding) => ({ binding, resource }));
    return { cubes, into: device.createBindGroup({ layout, entries }) };
  };
  let begun: ReturnType<typeof begin> | undefined;
  let done = 0;
  const work = (piece: number, into: GPUBindGroup) => {
    const { up, groups } = PIECE;
    turn.write(0, new Uint32Array([0, (piece % up) * (THREADS.side / up), 4 * Math.floor(piece / up), 0]));
    const encoder = device.createCommandEncoder({ label });
    const pass = encoder.beginComputePass({ label });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, into);
    pass.dispatchWorkgroups(...groups);
    pass.end();
    device.queue.submit([encoder.finish()]);
  };
  return {
    get cubes() {
      return done === THREADS.pieces ? begun?.cubes : undefined;
    },
    further(pieces) {
      const until = Math.min(THREADS.pieces, done + pieces);
      if (until === done) return;
      begun ??= begin();
      for (; done < until; done += 1) work(done, begun.into);
    },
  };
}
