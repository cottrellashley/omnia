import { countsOf, growthIn } from '../../../kit/looks/plants.ts';
import { CROWNS, DEPTH_FORMAT, LEAVES } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { giveBackPicture, makeBakedSheet, makeBufferPool, makeInnerPicture } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';

/** Each group of the shader works out a block of so many pixels in each direction. */
const BLOCK = 8;

/** What the kit lays down of a leaf that shows, and of a piece of wood, in bytes. */
const [BYTES_A_LEAF, BYTES_A_STRIP] = [16, 24];
/** `grow` in `crowns.wgsl` works out so many strips at a time. */
const GROUP = 64;

const MOST = { operation: 'max', srcFactor: 'one', dstFactor: 'one' } as const;

/** The pictures of the crowns of trees, each with its smaller copies. `crowns.wgsl` says what stands in a pixel. */
export interface Crowns {
  /** Which way each leaf faces, how deep it lies, and how much of a pixel the crown covers. */
  readonly leaves: GPUTextureView;
  /** How light it is, how much of the sky it sees and how late it falls, and what bare wood covers without the leaves. */
  readonly skins: GPUTextureView;
  /** The leaves of each crown that show from outside, for whoever draws them one by one. */
  readonly shown: GPUBufferBinding;
  /** All the wood of each crown, for whoever draws it piece by piece. */
  readonly wood: GPUBufferBinding;
}

/** Paints them on the chip. */
export async function paintCrowns(chip: Chip): Promise<Crowns> {
  const { device } = chip;
  const { file, code, many, side, copies, strips, wood: allWood, pieces, branches, shows } = CROWNS;
  const { shown: room } = CROWNS;
  const module = await buildShader(chip, file, code, LEAVES);
  const format = 'rgba8unorm';
  const work = (label: string, entryPoint: string, constants: Record<string, number> = {}) => {
    return device.createComputePipelineAsync({
      label,
      layout: 'auto',
      compute: { module, entryPoint, constants },
    });
  };
  const paints = (label: string, vertex: string, fragment: string) => {
    return device.createRenderPipelineAsync({
      label,
      layout: 'auto',
      vertex: { module, entryPoint: vertex },
      fragment: { module, entryPoint: fragment, targets: [{ format }, { format }] },
      primitive: { topology: 'triangle-strip' },
      depthStencil: { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
    });
  };
  const [paintClumps, paintSprays, halve, keep, grow, ...paintsWood] = await Promise.all([
    paints('crowns', 'paint', 'lay'),
    paints('crowns of palms, ferns and grass', 'paint_spray', 'lay_spray'),
    work('smaller crowns', 'halve'),
    work('leaves that show', 'keep', { SHOWN: room }),
    work('the wood of crowns', 'grow'),
    ...shows.map((_, copy) => {
      return device.createRenderPipelineAsync({
        label: 'bare crowns',
        layout: 'auto',
        vertex: { module, entryPoint: 'wood', constants: { PIXELS: side / 2 ** copy } },
        fragment: {
          module,
          entryPoint: 'lay_wood',
          // Where two twigs cross, the one that covers more counts.
          targets: [{ format, blend: { color: MOST, alpha: MOST }, writeMask: GPUColorWrite.ALPHA }],
        },
        primitive: { topology: 'triangle-strip' },
      });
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
  const wood = makeBufferPool(chip, 'the wood of crowns', {
    slots: 1,
    bytes: many * allWood * BYTES_A_STRIP,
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
    const growth = growthIn(layer);
    const { stalks, leaves } = countsOf(growth);
    const isSpray = growth.lies !== 'in clumps';
    pass.setPipeline(isSpray ? paintSprays : paintClumps);
    pass.draw(4, isSpray ? stalks * pieces + leaves : strips, 0, layer * strips);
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
  pass.setPipeline(grow);
  const own = [{ binding: 0, resource: wood }];
  pass.setBindGroup(0, device.createBindGroup({ layout: grow.getBindGroupLayout(0), entries: own }));
  pass.dispatchWorkgroups(Math.ceil(allWood / GROUP), many);
  pass.end();
  // The wood comes last, because the smaller copies are made from the larger ones and would thin it out.
  for (const [copy, [ofBranches, ofTwigs]] of shows.entries()) {
    for (let layer = 0; layer < many; layer += 1) {
      // All others keep their leaves all the year.
      if (growthIn(layer).lies !== 'in clumps') continue;
      const view = (sheets[1] as GPUTexture).createView({
        dimension: '2d',
        baseArrayLayer: layer,
        arrayLayerCount: 1,
        baseMipLevel: copy,
        mipLevelCount: 1,
      });
      const bare = encoder.beginRenderPass({
        colorAttachments: [{ view, loadOp: 'load', storeOp: 'store' }],
      });
      bare.setPipeline(paintsWood[copy] as GPURenderPipeline);
      bare.draw(2 * (pieces + 1), ofBranches, 0, layer * allWood);
      bare.draw(2 * (pieces + 1), ofTwigs, 0, layer * allWood + branches);
      bare.end();
    }
  }
  device.queue.submit([encoder.finish()]);
  giveBackPicture(chip, depths);
  const [leaves, skins] = sheets.map((sheet) => sheet.createView({ dimension: '2d-array' }));
  return { leaves: leaves as GPUTextureView, skins: skins as GPUTextureView, shown, wood };
}
