import { FACES_A_PAGE } from '../../../contract/lives.ts';
import type { PageName } from '../../../contract/pages.ts';
import {
  CROWDS,
  DEPTH_FORMAT,
  EDGES,
  EYE,
  FILLED,
  FILLED_FORMATS,
  LIVES,
  SHADE,
  SHADE_FORMAT,
  TREES,
} from '../../../kit/shaders/pieces.ts';
import { BYTES_A_FACE } from '../../../kit/templates/building/chip.ts';
import { BYTES_A_ROW, type CrowdsOnPage } from '../../../kit/templates/crowd/chip.ts';
import type { Chip } from '../../gpu/chip.ts';
import { type BufferPool, makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import { StaysNumbers, type TablesHeld } from '../../plan/lives.ts';
import type { Plan } from '../../plan/plan.ts';
import type { GroundStage } from './buildings.ts';
import { paintCrowns } from './crowns.ts';
import treeShadeCode from './tree-shade.wgsl?raw';
import treesCode from './trees.wgsl?raw';

/* What stands on the ground by the many. For now that is its trees. All of a page are drawn in one go. */

/** Where the crowds of a page that is held stand on the chip. */
export interface CrowdsHeld {
  crowds(page: PageName): CrowdsInSlot | undefined;
}

export interface CrowdsInSlot extends CrowdsOnPage {
  /** How many rows stand before their first one in the slot of the page. */
  readonly behind: number;
}

export interface CrowdsStage extends Pick<GroundStage, 'draw' | 'shade' | 'between'> {
  /** Takes in the crowds of a plan. They are drawn until the next plan comes. */
  take(plan: Plan, held: TablesHeld & CrowdsHeld): void;
}

/** The rows of crowds stand in the slot of the faces of their page, so there is room for so many. */
export const ROWS_A_SLOT = (FACES_A_PAGE * BYTES_A_FACE) / BYTES_A_ROW;

/** The trees of one page: how many there are, and the first of them among the rows of all slots. */
interface Trees {
  readonly first: number;
  readonly many: number;
}

export async function buildCrowds(
  chip: Chip,
  sight: GPUBufferBinding,
  { stays, faces }: { readonly stays: BufferPool; readonly faces: BufferPool },
  most: number,
  shade: GPUBufferBinding,
): Promise<CrowdsStage> {
  const { device } = chip;
  const usage = GPUBufferUsage.STORAGE;
  const numbers = new StaysNumbers(most);
  const slots = stays.slots.count;
  const pages = makeBufferPool(chip, 'pages with crowds', { slots: 1, bytes: numbers.rows.bytes, usage });
  const pageOfSlot = makeBufferPool(chip, 'page of each slot with crowds', {
    slots: 1,
    bytes: 4 * slots,
    usage,
  });
  const ground = 'engine/stages/ground';
  const [crowns, trees, casting] = await Promise.all([
    paintCrowns(chip),
    buildShader(chip, `${ground}/trees.wgsl`, treesCode, EYE, FILLED, EDGES, LIVES, CROWDS, TREES),
    buildShader(chip, `${ground}/tree-shade.wgsl`, treeShadeCode, SHADE, LIVES, CROWDS, TREES),
  ]);
  const constants = { ROWS_A_SLOT };
  const topology = 'triangle-strip';
  const drawing = { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true } as const;
  const targets = FILLED_FORMATS.map((format) => ({ format }));
  const [crown, stem, casts] = await Promise.all([
    device.createRenderPipelineAsync({
      label: 'crowns of trees',
      layout: 'auto',
      vertex: { module: trees, entryPoint: 'crown', constants },
      fragment: { module: trees, entryPoint: 'leaf', targets },
      primitive: { topology },
      depthStencil: drawing,
    }),
    device.createRenderPipelineAsync({
      label: 'stems of trees',
      layout: 'auto',
      vertex: { module: trees, entryPoint: 'stem', constants },
      fragment: { module: trees, entryPoint: 'bark', targets },
      primitive: { topology },
      depthStencil: drawing,
    }),
    device.createRenderPipelineAsync({
      label: 'shadows of trees',
      layout: 'auto',
      vertex: { module: casting, constants },
      fragment: { module: casting, targets: [] },
      primitive: { topology },
      depthStencil: { ...drawing, format: SHADE_FORMAT },
    }),
  ]);
  const smoothly = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
  });
  const reading = (from: GPURenderPipeline, first: GPUBufferBinding, pictures: readonly GPUTextureView[]) => {
    const lists = [{ buffer: stays.buffer }, { buffer: faces.buffer }, pages.at(0), pageOfSlot.at(0)];
    const resources = [first, ...lists, ...(pictures.length > 0 ? [smoothly, ...pictures] : [])];
    const entries = resources.map((resource, binding) => ({ binding, resource }));
    return device.createBindGroup({ layout: from.getBindGroupLayout(0), entries });
  };
  const reads = {
    crown: reading(crown, sight, [crowns.leaves, crowns.skins]),
    stem: reading(stem, sight, []),
    casts: reading(casts, shade, [crowns.leaves]),
  };
  const rowOfSlot = new Uint32Array(slots);
  let drawn: readonly Trees[] = [];
  let between: CrowdsStage['between'];
  const drawAll = (pass: GPURenderPassEncoder, by: GPURenderPipeline, group: GPUBindGroup) => {
    pass.setPipeline(by);
    pass.setBindGroup(0, group);
    for (const { first, many } of drawn) pass.draw(4, many, 0, first);
  };
  return {
    get between() {
      return between;
    },
    take(plan, held) {
      numbers.take(plan, held);
      between = undefined;
      const middle = plan.things.find(({ thing }) => thing === plan.centre?.thing)?.at ?? [0, 0, 0];
      /** How far the ground in the middle of the picture lies from the middle of the body. */
      const ground = Math.hypot(...middle);
      drawn = plan.stays.flatMap(({ of, metre, pages }) => {
        return pages.flatMap(({ page, radius }): Trees[] => {
          const [slot, row, crowds] = [held.stays(page), numbers.rowOf(page), held.crowds(page)];
          if (slot === undefined || row === undefined || !crowds || crowds.trees === 0) return [];
          rowOfSlot[slot] = row;
          if (of === plan.centre?.thing) {
            const [low, high] = [radius - ground, radius - ground + crowds.high * metre];
            between = between ? [Math.min(between[0], low), Math.max(between[1], high)] : [low, high];
          }
          return [{ first: slot * ROWS_A_SLOT + crowds.behind, many: crowds.trees }];
        });
      });
      if (drawn.length === 0) return;
      pages.write(0, numbers.rows.written);
      pageOfSlot.write(0, rowOfSlot);
    },
    draw(pass) {
      if (drawn.length === 0) return;
      drawAll(pass, stem, reads.stem);
      drawAll(pass, crown, reads.crown);
    },
    shade(pass) {
      if (drawn.length > 0) drawAll(pass, casts, reads.casts);
    },
  };
}
