import { contentIn, unpacked } from '../../../contract/page-file.ts';
import type { PageName } from '../../../contract/pages.ts';
import { buildDrawing, type Drawing, type Held } from '../../../engine/draw/draw.ts';
import { type Chip, openChip } from '../../../engine/gpu/chip.ts';
import type { Pool } from '../../../engine/gpu/pools.ts';
import type { PictureTimes } from '../../../engine/gpu/timers.ts';
import type { Grid, Plan, Shown } from '../../../engine/plan/plan.ts';
import { NATURAL, type Style } from '../../../engine/shared/finish.ts';
import { shownAs } from '../../../engine/shared/picture.ts';

/* Draws plans in a page that has no engine: on a chip of its own, from cooked pages that it fetches by their names. */

/** How a drawing is built, where that is not as the engine builds it. */
export interface How {
  readonly style?: Partial<Style>;
  readonly looks?: readonly string[];
}

export interface Drawer {
  readonly chip: Chip;
  readonly drawing: Drawing;
  /** Brings every page that a plan names, and says where the grids of each stand on the chip. */
  hold(plan: Plan): Promise<Held>;
}

/** Opens a chip and builds all that draws. Pictures can go to the canvas, or to any texture of the same format. */
export async function openDrawer(
  canvas: HTMLCanvasElement,
  { style, ...others }: How = {},
  tell: (times: PictureTimes) => void = () => {},
): Promise<Drawer> {
  const chip = await openChip();
  chip.device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
  const format = navigator.gpu.getPreferredCanvasFormat();
  const context = canvas.getContext('webgpu') as GPUCanvasContext;
  context.configure({ device: chip.device, format, viewFormats: [shownAs(format)], alphaMode: 'opaque' });
  const drawing = await buildDrawing(chip, {
    slots: { tiles: 1024, looks: 4096, stays: 1 },
    format,
    first: canvas,
    ...others,
    style: { ...NATURAL, ...style },
    tell,
  });
  // Else the first pictures would show a clear sky, and the clouds would come in over the next ones.
  await drawing.whole();
  // The slots of each page, with the one that was asked for the longest ago at the front.
  const [tiles, looks] = [new Map<PageName, readonly number[]>(), new Map<PageName, readonly number[]>()];
  return {
    chip,
    drawing,
    async hold(plan) {
      const needed = new Set(pagesIn(plan));
      for (const held of [tiles, looks]) {
        for (const [page, slots] of [...held]) {
          if (!needed.has(page)) continue;
          held.delete(page);
          held.set(page, slots);
        }
      }
      await Promise.all([...needed].map((page) => bring(page, needed)));
      return {
        tile: (page) => tiles.get(page)?.[0],
        look: (page, grid) => looks.get(page)?.[grid],
        stays: () => undefined,
      };
    },
  };

  async function bring(page: PageName, needed: ReadonlySet<PageName>): Promise<void> {
    if (tiles.has(page) || looks.has(page)) return;
    const answer = await fetch(`/pages/${page}`);
    const { value: whole, fault: packed } = await unpacked(new Uint8Array(await answer.arrayBuffer()));
    if (!whole) throw new Error(packed);
    const { value, fault } = await contentIn(page, whole);
    if (!value) throw new Error(fault);
    const { pools } = drawing;
    if ('grid' in value) {
      const slots = roomIn(pools.tiles.pool, tiles, 1, needed);
      pools.tiles.pool.write(slots[0] as number, value.grid);
      tiles.set(page, slots);
    } else if ('grids' in value) {
      const slots = roomIn(pools.looks.pool, looks, value.grids.length, needed);
      for (const [at, grid] of value.grids.entries()) pools.looks.pool.write(slots[at] as number, grid);
      looks.set(page, slots);
    }
    // More is written here at once than the open buffers hold, so each page is handed over by itself.
    chip.sending.carry();
    await chip.device.queue.onSubmittedWorkDone();
  }
}

/** Takes so many slots. Where too few are free, pages go out that this picture does not need. */
function roomIn(
  { slots }: Pool,
  held: Map<PageName, readonly number[]>,
  many: number,
  needed: ReadonlySet<PageName>,
): number[] {
  for (const [page, theirs] of held) {
    if (slots.free >= many) break;
    if (needed.has(page)) continue;
    for (const slot of theirs) slots.giveBack(slot);
    held.delete(page);
  }
  return Array.from({ length: many }, () => {
    const slot = slots.take();
    if (slot === undefined) throw new Error('One picture needs more grids than there is room for.');
    return slot;
  });
}

function* pagesIn({ globes, things }: Plan): Generator<PageName> {
  const pages = ({ now, next }: Partial<Shown> = {}) => {
    return [now, next?.grid].flatMap((grid) => (isHeld(grid) ? [grid.page] : []));
  };
  for (const { tiles } of globes.flatMap(({ layers }) => layers)) {
    for (const { shown, behind } of tiles) yield* [...pages(shown), ...pages(behind)];
  }
  for (const { ball } of things) {
    for (const { faces } of ball?.layers ?? []) yield* faces.flatMap((face) => pages(face));
  }
}

function isHeld(grid: Grid | undefined): grid is Exclude<Grid, string> {
  return grid !== undefined && typeof grid !== 'string';
}
