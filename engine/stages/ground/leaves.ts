import { MOST_STALKS } from '../../../kit/looks/plants.ts';
import {
  COVER,
  CROWDS,
  CROWNS,
  DEPTH_FORMAT,
  EDGES,
  EYE,
  FILLED,
  FILLED_FORMATS,
  LAID,
  LEAVES,
  LIVES,
  TREES,
} from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { WorkPass } from '../../gpu/passes.ts';
import { makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import closeCode from './close.wgsl?raw';
import type { CrowdLists, Drawn } from './crowds.ts';
import type { Crowns } from './crowns.ts';
import { SHELVES } from './faces.ts';
import type { CoverPictures } from './land.ts';
import leavesCode from './leaves.wgsl?raw';
import { NO_SURVEY, sitePieces } from './sites.ts';

/*
 * The trees that a visitor stands right before. Each of their leaves is drawn by itself, and so is each branch. The chip
 * finds these trees for every picture anew.
 */

export interface LeavesStage {
  /** Finds the trees that are so close. It runs after the light of the lamps is laid on the cover, and before any tree is drawn. */
  readonly finds: WorkPass;
  /** Reads what light of lamps falls on the ground from these pictures from now on. */
  lit(cover: Pick<CoverPictures, 'colours' | 'lamps'>): void;
  /** Reads the leaves and the wood of these crowns from now on. */
  reads(crowns: LeavesOfCrowns): void;
  /**
   * Takes the trees of each page. The widest crown that may be among them is so many pixels wide, and the barest has no less
   * than so many of its leaves, from 0 to 1.
   */
  take(trees: readonly Drawn[], widest: number, leaves: number): void;
  draw(pass: GPURenderPassEncoder): void;
}

/** The wood of a crown of fewer pixels is drawn as one picture. */
const CLOSE_FROM = 280;
/** The leaves of no crown of fewer pixels are drawn by themselves. `in_leaves` in the kit has the same number. */
const LEAVES_FROM = 170;
/**
 * So much of its wood the picture of a bare crown shows, from which it goes over into its single twigs. A crown shows all of
 * it once it is so many pixels wide.
 */
const [PAINTED_WOOD, ALL_WOOD_FROM] = [0.143, 900];
/** There is room for so many trees that are close. They would cover the picture several times over. */
const MOST_TREES = 1024;
/** One group of the shader looks at so many trees, and there is room for so many groups on each shelf. */
const [GROUP, MOST_GROUPS] = [64, 4096];
/** What the shader keeps of a tree, and what the chip is told of a draw, in bytes. */
const [BYTES_A_TREE, BYTES_A_DRAW] = [64, 16];
/** The corners of the two triangles that a leaf is cut out of. */
const CORNERS = 6;

/** `shown` holds the leaves of each crown that show from outside, and `wood` all its wood. */
type LeavesOfCrowns = Pick<Crowns, 'shown' | 'wood'>;

export async function buildLeaves(
  chip: Chip,
  sight: GPUBufferBinding,
  crowns: LeavesOfCrowns,
  { constants, onShelves }: CrowdLists,
  elevation: readonly GPUBindGroupEntry[],
): Promise<LeavesStage> {
  const { device } = chip;
  const { STORAGE, INDIRECT } = GPUBufferUsage;
  const pool = (name: string, bytes: number, usage: GPUBufferUsageFlags = STORAGE, slots = 1) => {
    return makeBufferPool(chip, name, { slots, bytes, usage });
  };
  const blocks = pool('trees that may be close', 8 * MOST_GROUPS, STORAGE, SHELVES);
  const close = pool('trees that are close', MOST_TREES * BYTES_A_TREE);
  const draws = pool('how many trees are close', 2 * BYTES_A_DRAW, STORAGE | INDIRECT);
  const ground = 'engine/stages/ground';
  const [finding, drawing] = await Promise.all([
    buildShader(
      chip,
      `${ground}/close.wgsl`,
      closeCode,
      EYE,
      FILLED,
      LIVES,
      CROWDS,
      ...sitePieces('trees', elevation),
      TREES,
      LAID,
      COVER,
    ),
    buildShader(
      chip,
      `${ground}/leaves.wgsl`,
      leavesCode,
      EYE,
      FILLED,
      EDGES,
      LIVES,
      CROWDS,
      // The close pass has already applied the site to each tree.
      NO_SURVEY,
      TREES,
      LEAVES,
      LAID,
      COVER,
    ),
  ]);
  const drawnBy = (label: string, vertex: string, fragment: string, constants?: Record<string, number>) => {
    return device.createRenderPipelineAsync({
      label,
      layout: 'auto',
      vertex: { module: drawing, entryPoint: vertex, ...(constants && { constants }) },
      fragment: {
        module: drawing,
        entryPoint: fragment,
        targets: FILLED_FORMATS.map((format) => ({ format })),
      },
      primitive: { topology: 'triangle-list' },
      depthStencil: { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
    });
  };
  const [finds, leaf, branch] = await Promise.all([
    device.createComputePipelineAsync({
      label: 'trees that are close',
      layout: 'auto',
      compute: { module: finding, constants },
    }),
    drawnBy('leaves', 'leaf', 'blade', { SHOWN: CROWNS.shown }),
    drawnBy('branches', 'branch', 'bark', { PAINTED_WOOD, CLOSE_FROM, ALL_WOOD_FROM }),
  ]);
  const reading = (from: GPUComputePipeline | GPURenderPipeline, ...all: readonly GPUBindingResource[]) => {
    const entries = all.map((resource, binding) => ({ binding, resource }));
    return device.createBindGroup({
      layout: from.getBindGroupLayout(0),
      entries: from === finds ? [...entries, ...elevation] : entries,
    });
  };
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  let readsOnShelves: ReturnType<CrowdLists['onShelves']> | undefined;
  const readsOf = ({ shown, wood }: LeavesOfCrowns) => ({
    leaf: reading(leaf, sight, close.at(0), shown),
    branch: reading(branch, sight, close.at(0), wood),
  });
  let reads = readsOf(crowns);

  const told = new Uint32Array(2 * MOST_GROUPS);
  /** The shelves with trees that may be close, each with how many groups look through them. */
  let turns: readonly { readonly shelf: number; readonly groups: number }[] = [];
  return {
    finds: {
      name: 'trees that are close',
      isNeeded: () => turns.length > 0 && readsOnShelves !== undefined,
      work(pass) {
        if (!readsOnShelves) return;
        pass.setPipeline(finds);
        const lists = readsOnShelves();
        for (const { shelf, groups } of turns) {
          pass.setBindGroup(0, lists[shelf] as GPUBindGroup);
          pass.dispatchWorkgroups(groups);
        }
      },
    },
    lit({ colours, lamps }) {
      readsOnShelves = onShelves((lists, shelf) => {
        const own = [blocks.at(shelf), close.at(0), draws.at(0)];
        return reading(finds, sight, ...lists, ...own, lamps, between, colours);
      });
    },
    reads(crowns) {
      reads = readsOf(crowns);
    },
    take(trees, widest, leaves) {
      const own = widest < LEAVES_FROM ? [] : trees;
      turns = [...Map.groupBy(own, ({ shelf }) => shelf)].map(([shelf, trees]) => {
        return { shelf, groups: tell(shelf, trees) };
      });
      readsOnShelves?.();
      if (turns.length === 0) return;
      const wood = CORNERS * CROWNS.pieces * piecesOfWood(widest, leaves);
      draws.write(0, Uint32Array.of(CORNERS * CROWNS.shown, 0, 0, 0, wood, 0, 0, 0));
    },
    draw(pass) {
      if (turns.length === 0) return;
      for (const [at, by, group] of [
        [0, leaf, reads.leaf],
        [1, branch, reads.branch],
      ] as const) {
        pass.setPipeline(by);
        pass.setBindGroup(0, group);
        pass.drawIndirect(draws.buffer, at * BYTES_A_DRAW);
      }
    },
  };

  /** Writes down which trees of a shelf the groups look at, and says how many groups that takes. */
  function tell(shelf: number, trees: readonly Drawn[]): number {
    let count = 0;
    for (const { first, many } of trees) {
      for (let at = 0; at < many && count < MOST_GROUPS; at += GROUP) {
        told[2 * count] = first + at;
        told[2 * count + 1] = Math.min(GROUP, many - at);
        count += 1;
      }
    }
    blocks.write(shelf, told.subarray(0, 2 * count));
    return count;
  }
}

/** How many pieces of wood any crown shows, where the widest and the barest are like this. The shader leaves out no others. */
function piecesOfWood(widest: number, leaves: number): number {
  return Math.max(MOST_STALKS, CROWNS.limbs, twigsShown(widest, leaves));
}

function twigsShown(widest: number, leaves: number): number {
  if (leaves >= 1) return 0;
  const near = Math.min(1, Math.max(0, (widest - CLOSE_FROM) / (ALL_WOOD_FROM - CLOSE_FROM)));
  const share = PAINTED_WOOD + (1 - PAINTED_WOOD) * near * near * (3 - 2 * near);
  // One more, because the shader counts with fewer digits.
  return Math.min(CROWNS.wood, Math.ceil(share * CROWNS.wood) + 1);
}
