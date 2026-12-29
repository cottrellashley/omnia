import { CROWNS, DEPTH_FORMAT, LEAVES } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { giveBackPicture, makeBakedSheet, makeBufferPool, makeInnerPicture } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';

/** Each group of the shader works out a block of so many pixels in each direction. */
const BLOCK = 8;

/** What the kit lays down of a leaf that shows, in bytes. */
const BYTES_A_LEAF = 16;

/** The pictures of the crowns of trees, each with its smaller copies. `crowns.wgsl` says what stands in a pixel. */
export interface Crowns {
  /** Which way each leaf faces, how deep it lies, and how much of a pixel the crown covers. */
  readonly leaves: GPUTextureView;
  /** How light it is, and how much of the sky it sees. */
  readonly skins: GPUTextureView;
  /** The leaves of each crown that show from outside, for whoever draws them one by one. */
  readonly shown: GPUBufferBinding;
}

/** Paints them on the chip. */
export async function paintCrowns(chip: Chip): Promise<Crowns> {
  const { device } = chip;
  const { file, code, many, side, copies, strips, shown: room } = CROWNS;
  const module = await buildShader(chip, file, code, LEAVES);
  const format = 'rgba8unorm';
  const [paint, halve, keep] = await Promise.all([
    device.createRenderPipelineAsync({
      label: 'crowns',
      layout: 'auto',
      vertex: { module, entryPoint: 'paint' },
      fragment: { module, entryPoint: 'lay', targets: [{ format }, { format }] },
      primitive: { topology: 'triangle-strip' },
      depthStencil: { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
    }),
    device.createComputePipelineAsync({
      label: 'smaller crowns',
      layout: 'auto',
      compute: { module, entryPoint: 'halve' },
    }),
    device.createComputePipelineAsync({
      label: 'leaves that show',
      layout: 'auto',
      compute: { module, entryPoint: 'keep', constants: { SHOWN: room } },
    }),
  ]);
  const sheets = ['leaves of crowns', 'skins of crowns'].map((name) => {
    return makeBakedSheet(chip, name, { side, layers: many, copies });
  }) as [GPUTexture, GPUTexture];
  const shown = makeBufferPool(chip, 'leaves that show', {
    slots: 1,
    bytes: many * room * BYTES_A_LEAF,
    usage: GPUBufferUsage.STORAGE,
  }).at(0);
  const depths = makeInnerPicture(chip, 'how deep the leaves lie', {
    width: side,
    height: side,
    format: DEPTH_FORMAT,
  });
  const encoder = device.createCommandEncoder({ label: 'crowns' });
  for (let layer = 0; layer < many; layer += 1) {
    const pass = encoder.beginRenderPass({
      colorAttachments: sheets.map((sheet) => ({
        view: sheet.createView({
          dimension: '2d',
          baseArrayLayer: layer,
          arrayLayerCount: 1,
          mipLevelCount: 1,
        }),
        loadOp: 'clear',
        storeOp: 'store',
      })),
      depthStencilAttachment: {
        view: depths.createView(),
        depthClearValue: 0,
        depthLoadOp: 'clear',
        depthStoreOp: 'discard',
      },
    });
    pass.setPipeline(paint);
    pass.draw(4, strips, 0, layer * strips);
    pass.end();
  }
  const pass = encoder.beginComputePass({ label: 'smaller crowns' });
  pass.setPipeline(halve);
  for (const sheet of sheets) {
    for (let copy = 1; copy <= copies; copy += 1) {
      const entries = [copy - 1, copy].map((baseMipLevel, binding) => ({
        binding,
        resource: sheet.createView({ dimension: '2d-array', baseMipLevel, mipLevelCount: 1 }),
      }));
      pass.setBindGroup(0, device.createBindGroup({ layout: halve.getBindGroupLayout(0), entries }));
      const groups = Math.ceil(side / 2 ** copy / BLOCK);
      pass.dispatchWorkgroups(groups, groups, many);
    }
  }
  const whole = sheets[0].createView({ dimension: '2d-array', baseMipLevel: 0, mipLevelCount: 1 });
  const lists = [whole, shown].map((resource, binding) => ({ binding, resource }));
  pass.setPipeline(keep);
  pass.setBindGroup(0, device.createBindGroup({ layout: keep.getBindGroupLayout(0), entries: lists }));
  pass.dispatchWorkgroups(many);
  pass.end();
  device.queue.submit([encoder.finish()]);
  giveBackPicture(chip, depths);
  const [leaves, skins] = sheets.map((sheet) => sheet.createView({ dimension: '2d-array' }));
  return { leaves: leaves as GPUTextureView, skins: skins as GPUTextureView, shown };
}
