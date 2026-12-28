import { HILLS } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeBakedCube } from '../gpu/pools.ts';
import { buildShader } from '../gpu/shaders.ts';

/** Each group of the shader works out a block of so many pixels in each direction. */
const BLOCK = 4;

/**
 * Works out the bricks of pattern that the looks are made of, on the chip, and gives them in the order of the kit.
 * Reading them costs a picture far less than making them.
 */
export async function bakeHills(chip: Chip): Promise<readonly GPUTexture[]> {
  const { device } = chip;
  const module = await buildShader(chip, HILLS.file, HILLS.code);
  const pipelineOf = (entryPoint: string) => {
    return device.createComputePipelineAsync({
      label: entryPoint,
      layout: 'auto',
      compute: { module, entryPoint },
    });
  };
  const halve = await pipelineOf('halve');
  return Promise.all(
    HILLS.bricks.map(async ({ name, bake, side, copies }) => {
      const pipeline = await pipelineOf(bake);
      const brick = makeBakedCube(chip, name, { side, format: 'rgba8snorm', copies });
      const encoder = device.createCommandEncoder({ label: name });
      const fill = (by: GPUComputePipeline, copy: number, ...reads: readonly GPUBindGroupEntry[]) => {
        const onto = { binding: 0, resource: only(brick, copy) };
        const pass = encoder.beginComputePass({ label: name });
        pass.setPipeline(by);
        pass.setBindGroup(
          0,
          device.createBindGroup({ layout: by.getBindGroupLayout(0), entries: [onto, ...reads] }),
        );
        const groups = Math.ceil(side / 2 ** copy / BLOCK);
        pass.dispatchWorkgroups(groups, groups, groups);
        pass.end();
      };
      fill(pipeline, 0);
      for (let copy = 1; copy <= copies; copy += 1) {
        fill(halve, copy, { binding: 1, resource: only(brick, copy - 1) });
      }
      device.queue.submit([encoder.finish()]);
      return brick;
    }),
  );
}

/** One copy of a brick by itself: 0 is the brick, and each next one is half as large. */
function only(brick: GPUTexture, copy: number): GPUTextureView {
  return brick.createView({ baseMipLevel: copy, mipLevelCount: 1 });
}
