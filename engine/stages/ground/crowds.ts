import type { PageName } from '../../../contract/pages.ts';
import { CROWDS, sizeOfSort } from '../../../kit/looks/crowds.ts';
import { BYTES_A_FACE } from '../../../kit/templates/building/chip.ts';
import { BYTES_A_ROW, type CrowdsOnPage } from '../../../kit/templates/crowd/chip.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { BufferPool } from '../../gpu/pools.ts';
import type { Plan } from '../../plan/plan.ts';
import type { GroundStage } from './buildings.ts';
import { FACES_A_PIECE, type FacesHeld } from './faces.ts';
import { buildFiles, type FilesStage } from './files.ts';
import { onShelf, type Standing } from './standing.ts';
import { buildTrees } from './trees.ts';
import type { BlocksDrawn } from './who.ts';

/* What stands on the ground by the many, or goes over it: trees, and whoever goes along a line. */

/** Where the crowds of a page that is held stand on the chip: behind its faces, on the same pieces. */
export interface CrowdsHeld {
  crowds(page: PageName): CrowdsInSlot | undefined;
}

export interface CrowdsInSlot extends CrowdsOnPage {
  /** How many rows stand before their first one in the slot of the page. */
  readonly behind: number;
}

export type DrawCrowds = Pick<GroundStage, 'draw' | 'shade'>;

export interface CrowdsStage
  extends DrawCrowds,
    Pick<GroundStage, 'between'>,
    Pick<FilesStage, 'before' | 'over'> {
  /**
   * Takes in the crowds of a plan, for a picture of so many pixels, where so many of the lamps are lit. They are drawn until
   * the next plan comes.
   */
  take(
    plan: Plan,
    held: FacesHeld & CrowdsHeld,
    picture: { readonly pixels: readonly [across: number, down: number]; readonly lit: number },
  ): void;
  /** Whether the last plan has plants that nobody can draw yet, because their crowns are not painted. */
  readonly lacksCrowns: boolean;
  /** Paints the crowns of all plants, while pictures go on. */
  paintAll(): Promise<void>;
}

/** No crown looks more than so many times as wide as its tree is high, not even where it stands near to the eye. */
const WIDEST = 2;

/** So many rows of crowds a piece has room for. */
export const ROWS_A_PIECE = (FACES_A_PIECE * BYTES_A_FACE) / BYTES_A_ROW;

/** Some rows of a page: the shelf that they stand on, the first of them there, and how many things they tell of. */
export interface Drawn {
  readonly shelf: number;
  readonly first: number;
  readonly many: number;
}

/** What every shader that draws crowds reads. */
export interface CrowdLists {
  readonly constants: { readonly ROWS_A_PIECE: number };
  /**
   * What a shader binds for each shelf, made as `bind` says from the stays, the rows on that shelf, the pages, and which of
   * those stands on each of its pieces. It is asked for while a plan is taken in, as `onShelves` in `standing.ts` is.
   */
  onShelves(
    bind: (lists: readonly GPUBindingResource[], shelf: number) => GPUBindGroup,
  ): () => readonly GPUBindGroup[];
}

export function listsOfCrowds({ stays }: { readonly stays: BufferPool }, standing: Standing): CrowdLists {
  return {
    constants: { ROWS_A_PIECE },
    onShelves(bind) {
      let shelf = 0;
      return standing.onShelves(({ faces, pageOfPiece }) => {
        const group = bind([{ buffer: stays.buffer }, faces, standing.pages, pageOfPiece], shelf);
        shelf += 1;
        return group;
      });
    },
  };
}

export async function buildCrowds(
  chip: Chip,
  sight: GPUBufferBinding,
  pools: { readonly stays: BufferPool },
  standing: Standing,
  shade: GPUBufferBinding,
  elevation: readonly GPUBindGroupEntry[],
): Promise<CrowdsStage> {
  const lists = listsOfCrowds(pools, standing);
  const [trees, files] = await Promise.all([
    buildTrees(chip, sight, shade, lists, elevation),
    buildFiles(chip, sight, shade, lists),
  ]);
  let between: CrowdsStage['between'];
  let lacksCrowns = false;
  return {
    // The trees that are close ask how much lamplight falls on them, so they are found last.
    before: [...files.before, trees.finds],
    over(cover) {
      trees.over(cover);
      files.over(cover);
    },
    get between() {
      return between;
    },
    get lacksCrowns() {
      return lacksCrowns;
    },
    paintAll: trees.paintAll,
    take(plan, held, { pixels, lit }) {
      between = undefined;
      lacksCrowns = false;
      const middle = plan.things.find(({ thing }) => thing === plan.centre?.thing)?.at ?? [0, 0, 0];
      /** How far the ground in the middle of the picture lies from the middle of the body. */
      const ground = Math.hypot(...middle);
      const [stood, blocks]: [Drawn[], BlocksDrawn[]] = [[], []];
      /** How high the highest tree may be, and how many leaves the barest has. */
      let [highest, leaves] = [0, 1];
      for (const { of, metre, risen, year, pages } of plan.stays) {
        for (const { page, radius, comesOut } of pages) {
          const [faces, crowds] = [held.faces(page), held.crowds(page)];
          if (standing.rowOf(page) === undefined || !faces || !crowds) continue;
          if (crowds.trees === 0 && crowds.blocks.length === 0) continue;
          if (of === plan.centre?.thing) {
            const [low, high] = [radius - ground, radius - ground + crowds.high * metre * risen];
            between = between ? [Math.min(between[0], low), Math.max(between[1], high)] : [low, high];
          }
          const { shelf, row } = onShelf(faces.first, ROWS_A_PIECE);
          const first = row + crowds.behind;
          if (crowds.crowns > trees.painted) {
            lacksCrowns = true;
          } else if (crowds.trees > 0) {
            stood.push({ shelf, first, many: crowds.trees });
            highest = Math.max(highest, crowds.high);
            leaves = Math.min(leaves, year?.leaves ?? 1);
          }
          for (const { look, ...some } of crowds.blocks) {
            if (isTooSmall(look, comesOut / metre)) continue;
            blocks.push({ sort: look, shelf, first: first + some.first, many: some.many });
          }
        }
      }
      const metre = Math.min(...pixels) / plan.width;
      trees.take(stood, WIDEST * highest * metre, leaves);
      files.take(blocks, plan.date, { metre, lit, pixels });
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
