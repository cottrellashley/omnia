import { HILLS } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeBakedCube } from '../gpu/pools.ts';
import { buildShader } from '../gpu/shaders.ts';

/** Each group of the shader works out a block of so many pixels in each direction. */
const BLOCK = 4;

/** The bricks of pattern that the looks are made of, in the order of the kit. */
export interface Hills {
  /** They are there at once, so whatever reads them can be built meanwhile. */
  readonly bricks: readonly GPUTexture[];
  /** Done once the pattern is in them. No picture is to be drawn before. */
  readonly baked: Promise<void>;
}

/** Works out the bricks on the chip. Reading them costs a picture far less than making them. */
export function makeHills(chip: Chip): Hills {
  const bricks = HILLS.bricks.map(({ name, side, copies }) => {
    return makeBakedCube(chip, name, { side, format: 'rgba8snorm', copies });
  });
  return { bricks, baked: bakeInto(chip, bricks) };
}

/** Works out the bricks, and waits until they are done. */
export async function bakeHills(chip: Chip): Promise<readonly GPUTexture[]> {
  const { bricks, baked } = makeHills(chip);
  await baked;
  return bricks;
}

async function bakeInto(chip: Chip, bricks: readonly GPUTexture[]): Promise<void> {
  const { device } = chip;
  const module = await buildShader(chip, HILLS.file, HILLS.code);
  const pipelineOf = (entryPoint: string) => {
    return device.createComputePipelineAsync({
      label: entryPoint,
      layout: 'auto',
      compute: { module, entryPoint },
    });
  };
  const halving = pipelineOf('halve');
  await Promise.all(
    HILLS.bricks.map(async ({ name, bake, side, copies }, at) => {
      const [halve, pipeline] = await Promise.all([halving, pipelineOf(bake)]);
      const brick = bricks[at] as GPUTexture;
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
    }),
  );
}

/** One copy of a brick by itself: 0 is the brick, and each next one is half as large. */
function only(brick: GPUTexture, copy: number): GPUTextureView {
  return brick.createView({ baseMipLevel: copy, mipLevelCount: 1 });
}
