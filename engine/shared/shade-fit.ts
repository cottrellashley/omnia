import { EYE, SHADE } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import type { WorkPass } from '../gpu/passes.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import { buildShader } from '../gpu/shaders.ts';
import type { Sight } from '../plan/eye.ts';
import type { SharedPicture } from './picture.ts';
import type { ShadePass } from './shade.ts';
import fitCode from './shade-fit.wgsl?raw';

/*
 * The picture of the lamp has so many pixels and no more. This lays them over what the eye sees and over nothing else,
 * once the stages have filled the picture and before the lamp has its own. The chip finds that out by itself, so no
 * picture waits for an answer from it.
 */

/** One group of calls looks at so many pixels in each direction. */
const GROUP = 128;
/** Nothing is seen yet: the least is the highest number there is, and the most is 0. */
const NOTHING = new Uint32Array([0xffffffff, 0xffffffff, 0, 0]);

export interface FitPass {
  readonly pass: WorkPass;
  take(sight: Sight): void;
  /** Reads this picture from now on. */
  over(picture: Pick<SharedPicture, 'depths'>): void;
}

export async function buildFit(
  chip: Chip,
  sight: GPUBufferBinding,
  shade: Pick<ShadePass, 'numbers' | 'grids' | 'pass'>,
): Promise<FitPass> {
  const { device } = chip;
  const seen = makeBufferPool(chip, 'what the lamp has to show', {
    slots: 1,
    bytes: NOTHING.byteLength,
    usage: GPUBufferUsage.STORAGE,
  });
  const module = await buildShader(chip, 'engine/shared/shade-fit.wgsl', fitCode, EYE, SHADE);
  const pipelineFor = (entryPoint: string) => {
    return device.createComputePipelineAsync({
      label: entryPoint,
      layout: 'auto',
      compute: { module, entryPoint },
    });
  };
  const [look, lay] = await Promise.all([pipelineFor('look'), pipelineFor('lay')]);
  const readsOf = (pipeline: GPUComputePipeline, resources: Readonly<Record<number, GPUBindingResource>>) => {
    const entries = Object.entries(resources).map(([binding, resource]) => ({
      binding: Number(binding),
      resource,
    }));
    return device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries });
  };
  const readsToLay = readsOf(lay, { 2: shade.numbers, 3: shade.grids, 4: seen.at(0) });
  let readsToLook: GPUBindGroup;
  let groups: readonly [number, number] = [0, 0];
  return {
    take({ pixels: [across, down] }) {
      groups = [Math.ceil(across / GROUP), Math.ceil(down / GROUP)];
      seen.write(0, NOTHING);
    },
    over({ depths }) {
      readsToLook = readsOf(look, { 0: sight, 1: depths, 2: shade.numbers, 4: seen.at(0) });
    },
    pass: {
      name: 'room for the shadows',
      isNeeded: () => shade.pass.isNeeded?.() ?? true,
      work(pass) {
        pass.setPipeline(look);
        pass.setBindGroup(0, readsToLook);
        pass.dispatchWorkgroups(...groups);
        pass.setPipeline(lay);
        pass.setBindGroup(0, readsToLay);
        pass.dispatchWorkgroups(1);
      },
    },
  };
}
