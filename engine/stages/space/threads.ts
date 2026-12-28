import type { Chip } from '../../gpu/chip.ts';
import { makeBakedCube } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import { GRID } from './pieces.ts';
import threadsCode from './threads.wgsl?raw';

/** Each cube has so many pixels each way. That is 16 for an empty place. */
export const THREADS = { side: 128 } as const;
/** The shader works out so many pixels each way together. */
const TOGETHER = 4;

/** Where the threads of the grid lie that all webs are parts of, and where its knots do. `threads.wgsl` says how. */
export type Threads = readonly [threads: GPUTextureView, knots: GPUTextureView];

/**
 * Builds what works the threads out. That is done once, when a picture first asks for them, and they are held from then
 * on. Most visits never go so far out, and the two cubes take room on the chip.
 */
export async function buildThreads(chip: Chip): Promise<() => Threads> {
  const { device } = chip;
  const module = await buildShader(chip, 'engine/stages/space/threads.wgsl', threadsCode, GRID);
  const label = 'threads of a web';
  const pipeline = await device.createComputePipelineAsync({ label, layout: 'auto', compute: { module } });
  let made: Threads | undefined;
  const make = (): Threads => {
    const cubes = ['threads of a web', 'knots of a web'].map((name) => {
      return makeBakedCube(chip, name, { side: THREADS.side, format: 'rgba8snorm' }).createView();
    }) as [GPUTextureView, GPUTextureView];
    const encoder = device.createCommandEncoder({ label });
    const pass = encoder.beginComputePass({ label });
    pass.setPipeline(pipeline);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: cubes.map((resource, binding) => ({ binding, resource })),
      }),
    );
    const groups = THREADS.side / TOGETHER;
    pass.dispatchWorkgroups(groups, groups, groups);
    pass.end();
    device.queue.submit([encoder.finish()]);
    return cubes;
  };
  return () => {
    made ??= make();
    return made;
  };
}
