import { PRINTS } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeBakedSheet } from '../gpu/pools.ts';
import { buildShader } from '../gpu/shaders.ts';

/** Each group of the shader works out a block of so many pixels in each direction. */
const BLOCK = 8;

/** The flat patterns that natural ground is made of. */
export interface Prints {
  readonly prints: GPUTexture;
  readonly plates: GPUTexture;
}

/** Works them out on the chip, once. It is done when they can be read. */
export async function makePrints(chip: Chip): Promise<Prints> {
  const { device } = chip;
  const { side, copies } = PRINTS;
  const module = await buildShader(chip, PRINTS.file, PRINTS.code);
  const pipelineOf = (entryPoint: string) => {
    return device.createComputePipelineAsync({
      label: entryPoint,
      layout: 'auto',
      compute: { module, entryPoint },
    });
  };
  const [halve, prints, plates] = await Promise.all([
    pipelineOf('halve_print'),
    Promise.all(PRINTS.prints.map(pipelineOf)),
    Promise.all(PRINTS.plates.map(pipelineOf)),
  ]);
  const held: Prints = {
    prints: makeBakedSheet(chip, 'prints', { side, layers: prints.length, copies, format: 'rgba8snorm' }),
    plates: makeBakedSheet(chip, 'plates', {
      side,
      layers: plates.length,
      copies: 0,
      format: 'rgba16float',
    }),
  };
  const encoder = device.createCommandEncoder({ label: 'prints' });
  const fill = (
    by: GPUComputePipeline,
    binding: number,
    onto: GPUTexture,
    [layer, copy]: readonly [number, number],
    ...reads: readonly GPUBindGroupEntry[]
  ) => {
    const pass = encoder.beginComputePass({ label: by.label });
    pass.setPipeline(by);
    const entries = [{ binding, resource: only(onto, layer, copy) }, ...reads];
    pass.setBindGroup(0, device.createBindGroup({ layout: by.getBindGroupLayout(0), entries }));
    const groups = Math.ceil(side / 2 ** copy / BLOCK);
    pass.dispatchWorkgroups(groups, groups);
    pass.end();
  };
  for (const [layer, print] of prints.entries()) {
    fill(print, 0, held.prints, [layer, 0]);
    for (let copy = 1; copy <= copies; copy += 1) {
      const larger = { binding: 1, resource: only(held.prints, layer, copy - 1) };
      fill(halve, 0, held.prints, [layer, copy], larger);
    }
  }
  for (const [layer, plate] of plates.entries()) fill(plate, 2, held.plates, [layer, 0]);
  device.queue.submit([encoder.finish()]);
  return held;
}

/** One copy of one print by itself: 0 is the print, and each next one is half as large. */
function only(sheet: GPUTexture, layer: number, copy: number): GPUTextureView {
  return sheet.createView({
    dimension: '2d',
    baseArrayLayer: layer,
    arrayLayerCount: 1,
    baseMipLevel: copy,
    mipLevelCount: 1,
  });
}
