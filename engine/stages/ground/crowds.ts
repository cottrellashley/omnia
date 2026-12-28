import { FACES_A_PAGE } from '../../../contract/lives.ts';
import type { PageName } from '../../../contract/pages.ts';
import { CROWDS, sizeOfSort } from '../../../kit/looks/crowds.ts';
import { BYTES_A_FACE } from '../../../kit/templates/building/chip.ts';
import { BYTES_A_ROW, type CrowdsOnPage } from '../../../kit/templates/crowd/chip.ts';
import type { Chip } from '../../gpu/chip.ts';
import { type BufferPool, makeBufferPool } from '../../gpu/pools.ts';
import { StaysNumbers, type TablesHeld } from '../../plan/lives.ts';
import type { Plan } from '../../plan/plan.ts';
import type { GroundStage } from './buildings.ts';
import { buildFiles, type FilesStage } from './files.ts';
import { buildTrees } from './trees.ts';
import type { BlocksDrawn } from './who.ts';

/* What stands on the ground by the many, or goes over it: trees, and whoever goes along a line. */

/** Where the crowds of a page that is held stand on the chip. */
export interface CrowdsHeld {
  crowds(page: PageName): CrowdsInSlot | undefined;
}

export interface CrowdsInSlot extends CrowdsOnPage {
  /** How many rows stand before their first one in the slot of the page. */
  readonly behind: number;
}

export type DrawCrowds = Pick<GroundStage, 'draw' | 'shade'>;

export interface CrowdsStage extends DrawCrowds, Pick<GroundStage, 'between'>, Pick<FilesStage, 'who'> {
  /** Takes in the crowds of a plan, for a picture of so many pixels. They are drawn until the next plan comes. */
  take(plan: Plan, held: TablesHeld & CrowdsHeld, pixels: readonly [across: number, down: number]): void;
}

/** No crown looks more than so many times as wide as its tree is high, not even where it stands near to the eye. */
const WIDEST = 2;

/** The rows of crowds stand in the slot of the faces of their page, so there is room for so many. */
export const ROWS_A_SLOT = (FACES_A_PAGE * BYTES_A_FACE) / BYTES_A_ROW;

/** Some rows of a page: the first of them among those of all slots, and how many things they tell of. */
export interface Drawn {
  readonly first: number;
  readonly many: number;
}

/** What every shader that draws crowds reads: the stays, the rows, the pages and which of them has a slot. */
export interface CrowdLists {
  readonly constants: { readonly ROWS_A_SLOT: number };
  readonly resources: readonly GPUBufferBinding[];
}

export async function buildCrowds(
  chip: Chip,
  sight: GPUBufferBinding,
  { stays, faces }: { readonly stays: BufferPool; readonly faces: BufferPool },
  most: number,
  shade: GPUBufferBinding,
): Promise<CrowdsStage> {
  const usage = GPUBufferUsage.STORAGE;
  const numbers = new StaysNumbers(most);
  const slots = stays.slots.count;
  const pages = makeBufferPool(chip, 'pages with crowds', { slots: 1, bytes: numbers.rows.bytes, usage });
  const pageOfSlot = makeBufferPool(chip, 'page of each slot with crowds', {
    slots: 1,
    bytes: 4 * slots,
    usage,
  });
  const lists: CrowdLists = {
    constants: { ROWS_A_SLOT },
    resources: [{ buffer: stays.buffer }, { buffer: faces.buffer }, pages.at(0), pageOfSlot.at(0)],
  };
  const [trees, files] = await Promise.all([
    buildTrees(chip, sight, shade, lists),
    buildFiles(chip, sight, shade, lists),
  ]);
  const rowOfSlot = new Uint32Array(slots);
  let between: CrowdsStage['between'];
  return {
    who: {
      name: files.who.name,
      work(pass) {
        files.who.work(pass);
        trees.find(pass);
      },
    },
    get between() {
      return between;
    },
    take(plan, held, pixels) {
      numbers.take(plan, held);
      between = undefined;
      const middle = plan.things.find(({ thing }) => thing === plan.centre?.thing)?.at ?? [0, 0, 0];
      /** How far the ground in the middle of the picture lies from the middle of the body. */
      const ground = Math.hypot(...middle);
      const [stood, blocks]: [Drawn[], BlocksDrawn[]] = [[], []];
      let highest = 0;
      for (const { of, metre, risen, comesOut, pages } of plan.stays) {
        for (const { page, radius } of pages) {
          const [slot, row, crowds] = [held.stays(page), numbers.rowOf(page), held.crowds(page)];
          if (slot === undefined || row === undefined || !crowds) continue;
          if (crowds.trees === 0 && crowds.blocks.length === 0) continue;
          rowOfSlot[slot] = row;
          if (of === plan.centre?.thing) {
            const [low, high] = [radius - ground, radius - ground + crowds.high * metre * risen];
            between = between ? [Math.min(between[0], low), Math.max(between[1], high)] : [low, high];
          }
          const first = slot * ROWS_A_SLOT + crowds.behind;
          if (crowds.trees > 0) {
            stood.push({ first, many: crowds.trees });
            highest = Math.max(highest, crowds.high);
          }
          for (const { look, ...some } of crowds.blocks) {
            if (isTooSmall(look, comesOut / metre)) continue;
            blocks.push({ sort: look, first: first + some.first, many: some.many });
          }
        }
      }
      const metre = Math.min(...pixels) / plan.width;
      trees.take(stood, WIDEST * highest * metre);
      files.take(blocks, plan.date, metre);
      if (stood.length + blocks.length === 0) return;
      pages.write(0, numbers.rows.written);
      pageOfSlot.write(0, rowOfSlot);
    },
    draw(pass) {
      trees.draw(pass);
      files.draw(pass);
    },
    shade(pass) {
      trees.shade(pass);
      files.shade(pass);
    },
  };
}

/** Whether none of a sort is large enough to come out, where that takes so many metres. A page tells sizes in steps. */
function isTooSmall(look: number, metres: number): boolean {
  const sort = CROWDS[look];
  return !sort || 1.1 * sizeOfSort(sort) < metres;
}
