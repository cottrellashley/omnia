import {
  COVER,
  CROWDS,
  DEPTH_FORMAT,
  EDGES,
  EYE,
  FILLED,
  FILLED_FORMATS,
  LAID,
  LIVES,
  SHADE,
  SHADE_FORMAT,
  TREES,
} from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { CrowdLists, DrawCrowds, Drawn } from './crowds.ts';
import { paintCrowns } from './crowns.ts';
import type { CoverPictures } from './land.ts';
import treeShadeCode from './tree-shade.wgsl?raw';
import treesCode from './trees.wgsl?raw';

/** The trees of a picture. All those of a page are drawn in one go. */
export interface TreesStage extends DrawCrowds {
  /** Takes the trees of each page: where the first of them stands, and how many there are. */
  take(trees: readonly Drawn[]): void;
  /** Reads what covers the ground from these pictures from now on. */
  over(cover: CoverPictures): void;
}

/** What is bound for each shelf. */
type OnShelves = ReturnType<CrowdLists['onShelves']>;

export async function buildTrees(
  chip: Chip,
  sight: GPUBufferBinding,
  shade: GPUBufferBinding,
  { constants, onShelves }: CrowdLists,
): Promise<TreesStage> {
  const { device } = chip;
  const ground = 'engine/stages/ground';
  const [crowns, trees, casting] = await Promise.all([
    paintCrowns(chip),
    buildShader(
      chip,
      `${ground}/trees.wgsl`,
      treesCode,
      EYE,
      FILLED,
      EDGES,
      LIVES,
      CROWDS,
      TREES,
      LAID,
      COVER,
    ),
    buildShader(chip, `${ground}/tree-shade.wgsl`, treeShadeCode, SHADE, LIVES, CROWDS, TREES),
  ]);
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
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const reading = (
    from: GPURenderPipeline,
    first: GPUBufferBinding,
    pictures: readonly GPUTextureView[],
    ...more: readonly GPUBindingResource[]
  ) => {
    return onShelves((lists) => {
      const all = [first, ...lists, ...(pictures.length > 0 ? [smoothly, ...pictures] : []), ...more];
      const entries = all.map((resource, binding) => ({ binding, resource }));
      return device.createBindGroup({ layout: from.getBindGroupLayout(0), entries });
    });
  };
  const reads: { crown?: OnShelves; readonly stem: OnShelves; readonly casts: OnShelves } = {
    stem: reading(stem, sight, []),
    casts: reading(casts, shade, [crowns.leaves]),
  };
  let drawn: readonly Drawn[] = [];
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
    take(trees) {
      drawn = trees;
      for (const groups of Object.values(reads)) groups();
    },
    over({ colours, lamps }) {
      const pictures = [crowns.leaves, crowns.skins];
      reads.crown = reading(crown, sight, pictures, lamps, between, colours);
    },
    draw(pass) {
      if (drawn.length === 0) return;
      drawAll(pass, stem, reads.stem());
      if (reads.crown) drawAll(pass, crown, reads.crown());
    },
    shade(pass) {
      if (drawn.length > 0) drawAll(pass, casts, reads.casts());
    },
  };
}
