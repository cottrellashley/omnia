import { CROWDS, EYE, FILES, LAID, LIVES } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { DrawPass } from '../../gpu/passes.ts';
import { buildShader } from '../../gpu/shaders.ts';
import { viewOnCover } from './cover.ts';
import lamplightCode from './lamplight.wgsl?raw';
import type { SortDrawn, Who } from './who.ts';

/*
 * The light that lamps throw on the ground by night. Whoever is in the picture has been found by then, so a lamp of a
 * street and the lamps of a car each lay theirs on the cover, flat as that is. The land, the walls and whoever goes there
 * read it from the cover, and nobody asks a single lamp.
 */

export interface LamplightStage {
  /** Lays the light of all lamps on the cover. It runs after the cover is drawn, and after everybody is found. */
  readonly pass: DrawPass;
  /** Takes the sorts of the picture. So many of the lamps are lit, from 0 to 1. */
  take(sorts: readonly SortDrawn[], lit: number, drawn: readonly [width: number, height: number]): void;
  /** Lays the light on this picture from now on. */
  onto(lamps: GPUTextureView): void;
}

/** Light upon light is more light. */
const MORE = { srcFactor: 'one', dstFactor: 'one' } as const;

export async function buildLamplight(chip: Chip, sight: GPUBufferBinding, who: Who): Promise<LamplightStage> {
  const { device } = chip;
  const file = 'engine/stages/ground/lamplight.wgsl';
  const module = await buildShader(chip, file, lamplightCode, EYE, LAID, LIVES, CROWDS, FILES);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'light of the lamps',
    layout: 'auto',
    vertex: { module },
    fragment: {
      module,
      targets: [
        { format: LAID.formats[2], blend: { color: MORE, alpha: MORE }, writeMask: GPUColorWrite.RED },
      ],
    },
    primitive: { topology: 'triangle-list' },
  });
  const reads = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [sight, ...who.found].map((resource, binding) => ({ binding, resource })),
  });
  let lamps: GPUTextureView | undefined;
  let shining: readonly SortDrawn[] = [];
  let view = viewOnCover([1, 1]);
  return {
    take(sorts, lit, drawn) {
      shining = lit > 0 ? sorts.filter(({ lays }) => lays === 'light') : [];
      view = viewOnCover(drawn);
    },
    onto(picture) {
      lamps = picture;
    },
    pass: {
      name: 'light of the lamps',
      isNeeded: () => shining.length > 0,
      onto() {
        if (!lamps) throw new Error('Say which picture of the cover the light of the lamps falls on.');
        return { colorAttachments: [{ view: lamps, loadOp: 'load', storeOp: 'store' }] };
      },
      draw(pass) {
        pass.setViewport(...view);
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, reads);
        for (const { sort } of shining) pass.drawIndirect(who.draws, who.placeOf(sort, 'laid'));
      },
    },
  };
}
