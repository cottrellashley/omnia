import { countsOf, growthIn } from '../../../kit/looks/plants.ts';
import { CROWNS, DEPTH_FORMAT, LEAVES } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import {
  type BufferPool,
  giveBackPicture,
  giveBackPool,
  makeBakedSheet,
  makeBufferPool,
  makeInnerPicture,
} from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';

/** Each group of the shader works out a block of so many pixels in each direction. */
const BLOCK = 8;

/** What the kit lays down of a leaf that shows, and of a piece of wood, in bytes. */
const [BYTES_A_LEAF, BYTES_A_STRIP] = [16, 24];
/** `grow` in `crowns.wgsl` works out so many strips at a time. */
const GROUP = 64;

const MOST = { operation: 'max', srcFactor: 'one', dstFactor: 'one' } as const;
const FORMAT = 'rgba8unorm';

/** The pictures of the crowns of plants, each with its smaller copies. `crowns.wgsl` says what stands in a pixel. */
export interface Crowns {
  /** So many of them there are, from the first on. */
  readonly many: number;
  /** Which way each leaf faces, how deep it lies, and how much of a pixel the crown covers. */
  readonly leaves: GPUTextureView;
  /** How light it is, how much of the sky it sees and how late it falls, and what bare wood covers without the leaves. */
  readonly skins: GPUTextureView;
  /** The leaves of each crown that show from outside, for whoever draws them one by one. */
  readonly shown: GPUBufferBinding;
  /** All the wood of each crown, for whoever draws it piece by piece. */
  readonly wood: GPUBufferBinding;
  /** Gives back what they take on the chip, once nobody reads them any more. */
  giveBack(): void;
}

/**
 * Paints so many crowns, from the first on, one after the other. `between` is waited for after each of them. So pictures can
 * go on, and none of them has to wait for more than one crown.
 */
export type PaintCrowns = (many: number, between?: () => Promise<unknown>) => Promise<Crowns>;

export async function buildCrowns(chip: Chip): Promise<PaintCrowns> {
  const { device } = chip;
  const { file, code, side, copies, strips, wood: allWood, pieces, branches, shows, shown: room } = CROWNS;
  const module = await buildShader(chip, file, code, LEAVES);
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
      fragment: { module, entryPoint: fragment, targets: [{ format: FORMAT }, { format: FORMAT }] },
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
          targets: [{ format: FORMAT, blend: { color: MOST, alpha: MOST }, writeMask: GPUColorWrite.ALPHA }],
        },
        primitive: { topology: 'triangle-strip' },
      });
    }),
  ]);

  return async (many, between) => {
    // Those of the trees of towns may still be read while all are painted, so the two have names of their own.
    const named = (name: string) => (many === CROWNS.many ? `all ${name}` : name);
    const [leaves, skins] = ['leaves of crowns', 'skins of crowns'].map((name) => {
      return makeBakedSheet(chip, named(name), { side, layers: many, copies });
    }) as [GPUTexture, GPUTexture];
    const pool = (name: string, slots: number, bytes: number, usage: GPUBufferUsageFlags): BufferPool => {
      return makeBufferPool(chip, named(name), { slots, bytes, usage });
    };
    const { STORAGE, UNIFORM } = GPUBufferUsage;
    const shown = pool('leaves that show', 1, many * room * BYTES_A_LEAF, STORAGE);
    const wood = pool('the wood of crowns', 1, many * allWood * BYTES_A_STRIP, STORAGE);
    const now = pool('the crown that is painted', many, 4, UNIFORM);
    const depths = makeInnerPicture(chip, named('how deep the leaves lie'), {
      width: side,
      height: side,
      format: DEPTH_FORMAT,
    });
    const sheets = [leaves, skins];
    /** One size of one crown in a sheet, for a pass that draws or for a shader that has a sheet in mind. */
    const only = (
      sheet: GPUTexture,
      layer: number,
      copy: number,
      dimension: '2d' | '2d-array' = '2d-array',
    ) => {
      return sheet.createView({
        dimension,
        baseArrayLayer: layer,
        arrayLayerCount: 1,
        baseMipLevel: copy,
        mipLevelCount: 1,
      });
    };
    const reading = (
      from: GPUComputePipeline,
      ...all: readonly (readonly [number, GPUBindingResource])[]
    ) => {
      const entries = all.map(([binding, resource]) => ({ binding, resource }));
      return device.createBindGroup({ layout: from.getBindGroupLayout(0), entries });
    };
    const whole = leaves.createView({ dimension: '2d-array', baseMipLevel: 0, mipLevelCount: 1 });

    const paintOne = (crown: number) => {
      const encoder = device.createCommandEncoder({ label: 'crowns' });
      const growth = growthIn(crown);
      const { stalks, leaves: ofOne } = countsOf(growth);
      const isSpray = growth.lies !== 'in clumps';
      const laying = encoder.beginRenderPass({
        colorAttachments: sheets.map((sheet) => {
          return { view: only(sheet, crown, 0, '2d'), loadOp: 'clear', storeOp: 'store' } as const;
        }),
        depthStencilAttachment: {
          view: depths.createView(),
          depthClearValue: 0,
          depthLoadOp: 'clear',
          depthStoreOp: 'discard',
        },
      });
      laying.setPipeline(isSpray ? paintSprays : paintClumps);
      laying.draw(4, isSpray ? stalks * pieces + ofOne : strips, 0, crown * strips);
      laying.end();

      now.write(crown, Uint32Array.of(crown));
      const pass = encoder.beginComputePass({ label: 'smaller crowns' });
      pass.setPipeline(halve);
      for (const sheet of sheets) {
        for (let copy = 1; copy <= copies; copy += 1) {
          pass.setBindGroup(
            0,
            reading(halve, [0, only(sheet, crown, copy - 1)], [1, only(sheet, crown, copy)]),
          );
          const groups = Math.ceil(side / 2 ** copy / BLOCK);
          pass.dispatchWorkgroups(groups, groups);
        }
      }
      pass.setPipeline(keep);
      pass.setBindGroup(0, reading(keep, [0, whole], [1, shown.at(0)], [2, now.at(crown)]));
      pass.dispatchWorkgroups(1);
      pass.setPipeline(grow);
      pass.setBindGroup(0, reading(grow, [0, wood.at(0)], [2, now.at(crown)]));
      pass.dispatchWorkgroups(Math.ceil(allWood / GROUP));
      pass.end();

      // The wood comes last, because the smaller copies are made from the larger ones and would thin it out. Whatever does not
      // grow in clumps keeps its leaves all the year.
      for (const [copy, [ofBranches, ofTwigs]] of isSpray ? [] : shows.entries()) {
        const bare = encoder.beginRenderPass({
          colorAttachments: [{ view: only(skins, crown, copy, '2d'), loadOp: 'load', storeOp: 'store' }],
        });
        bare.setPipeline(paintsWood[copy] as GPURenderPipeline);
        bare.draw(2 * (pieces + 1), ofBranches, 0, crown * allWood);
        bare.draw(2 * (pieces + 1), ofTwigs, 0, crown * allWood + branches);
        bare.end();
      }
      device.queue.submit([encoder.finish()]);
    };
    for (let crown = 0; crown < many; crown += 1) {
      paintOne(crown);
      await between?.();
    }
    giveBackPicture(chip, depths);
    giveBackPool(chip, now);
    return {
      many,
      leaves: leaves.createView({ dimension: '2d-array' }),
      skins: skins.createView({ dimension: '2d-array' }),
      shown: shown.at(0),
      wood: wood.at(0),
      giveBack() {
        for (const sheet of sheets) giveBackPicture(chip, sheet);
        for (const pool of [shown, wood]) giveBackPool(chip, pool);
      },
    };
  };
}
