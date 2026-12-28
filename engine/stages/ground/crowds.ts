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
import type { BufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { Plan } from '../../plan/plan.ts';
import type { GroundStage } from './buildings.ts';
import { paintCrowns } from './crowns.ts';
import { FACES_A_PIECE, type FacesHeld } from './faces.ts';
import { onShelf, type ShelfRead, type Standing } from './standing.ts';
import treeShadeCode from './tree-shade.wgsl?raw';
import treesCode from './trees.wgsl?raw';

/* What stands on the ground by the many. For now that is its trees. All of a page are drawn in one go. */

/** Where the crowds of a page that is held stand on the chip: behind its faces, on the same pieces. */
export interface CrowdsHeld {
  crowds(page: PageName): CrowdsInSlot | undefined;
}

export interface CrowdsInSlot extends CrowdsOnPage {
  /** How many rows stand before their first one on the pieces of the page. */
  readonly behind: number;
}

export interface CrowdsStage extends Pick<GroundStage, 'draw' | 'shade' | 'between'> {
  /** Takes in the crowds of a plan. They are drawn until the next plan comes. */
  take(plan: Plan, held: FacesHeld & CrowdsHeld): void;
}

/** So many rows of crowds a piece has room for. */
const ROWS_A_PIECE = (FACES_A_PIECE * BYTES_A_FACE) / BYTES_A_ROW;

/** The trees of one page: how many there are, the shelf that they stand on, and the first of them there. */
interface Trees {
  readonly shelf: number;
  readonly first: number;
  readonly many: number;
}

export async function buildCrowds(
  chip: Chip,
  sight: GPUBufferBinding,
  { stays }: { readonly stays: BufferPool },
  standing: Standing,
  shade: GPUBufferBinding,
): Promise<CrowdsStage> {
  const { device } = chip;
  const ground = 'engine/stages/ground';
  const [crowns, trees, casting] = await Promise.all([
    paintCrowns(chip),
    buildShader(chip, `${ground}/trees.wgsl`, treesCode, EYE, FILLED, EDGES, LIVES, CROWDS, TREES),
    buildShader(chip, `${ground}/tree-shade.wgsl`, treeShadeCode, SHADE, LIVES, CROWDS, TREES),
  ]);
  const constants = { ROWS_A_PIECE };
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
    return standing.onShelves(({ faces, pageOfPiece }: ShelfRead) => {
      const lists = [{ buffer: stays.buffer }, faces, standing.pages, pageOfPiece];
      const resources = [first, ...lists, ...(pictures.length > 0 ? [smoothly, ...pictures] : [])];
      const entries = resources.map((resource, binding) => ({ binding, resource }));
      return device.createBindGroup({ layout: from.getBindGroupLayout(0), entries });
    });
  };
  const reads = {
    crown: reading(crown, sight, [crowns.leaves, crowns.skins]),
    stem: reading(stem, sight, []),
    casts: reading(casts, shade, [crowns.leaves]),
  };
  let drawn: readonly Trees[] = [];
  let between: CrowdsStage['between'];
  const drawAll = (pass: GPURenderPassEncoder, by: GPURenderPipeline, groups: readonly GPUBindGroup[]) => {
    pass.setPipeline(by);
    let bound: number | undefined;
    for (const { shelf, first, many } of drawn) {
      if (shelf !== bound) pass.setBindGroup(0, groups[shelf] as GPUBindGroup);
      bound = shelf;
      pass.draw(4, many, 0, first);
    }
  };
  return {
    get between() {
      return between;
    },
    take(plan, held) {
      between = undefined;
      const middle = plan.things.find(({ thing }) => thing === plan.centre?.thing)?.at ?? [0, 0, 0];
      /** How far the ground in the middle of the picture lies from the middle of the body. */
      const ground = Math.hypot(...middle);
      drawn = plan.stays.flatMap(({ of, metre, pages }) => {
        return pages.flatMap(({ page, radius }): Trees[] => {
          const [faces, crowds] = [held.faces(page), held.crowds(page)];
          if (standing.rowOf(page) === undefined || !faces || !crowds || crowds.trees === 0) return [];
          if (of === plan.centre?.thing) {
            const [low, high] = [radius - ground, radius - ground + crowds.high * metre];
            between = between ? [Math.min(between[0], low), Math.max(between[1], high)] : [low, high];
          }
          const { shelf, row } = onShelf(faces.first, ROWS_A_PIECE);
          return [{ shelf, first: row + crowds.behind, many: crowds.trees }];
        });
      });
      for (const groups of Object.values(reads)) groups();
    },
    draw(pass) {
      if (drawn.length === 0) return;
      drawAll(pass, stem, reads.stem());
      drawAll(pass, crown, reads.crown());
    },
    shade(pass) {
      if (drawn.length > 0) drawAll(pass, casts, reads.casts());
    },
  };
}
