import { mapsOf } from '../../../contract/climate-page.ts';
import { isMade } from '../../../contract/made.ts';
import type { PageName } from '../../../contract/pages.ts';
import { buildDrawing, type Drawing, type Held, type Pools } from '../../../engine/draw/draw.ts';
import { type Chip, openChip } from '../../../engine/gpu/chip.ts';
import type { Slots } from '../../../engine/gpu/slots.ts';
import type { PictureTimes } from '../../../engine/gpu/timers.ts';
import { type CookedPage, cookedForm } from '../../../engine/load/fetcher/cooked.ts';
import type { Grid, Plan, Shown } from '../../../engine/plan/plan.ts';
import { NATURAL, type Style } from '../../../engine/shared/finish.ts';
import { shownAs } from '../../../engine/shared/picture.ts';
import type { Painted } from '../../../engine/shared/theme.ts';
import type { CoverOnPage } from '../../../engine/stages/ground/cover.ts';
import type { CrowdsInSlot } from '../../../engine/stages/ground/crowds.ts';
import { type FacesOfPage, piecesFor, ROOM_FOR_FACES } from '../../../engine/stages/ground/faces.ts';
import { NOTHING_CHANGES } from '../../../engine/stages/surface/grids.ts';

/* Draws plans in a page that has no engine: on a chip of its own, from cooked pages that it fetches by their names. */

/** How a drawing is built, where that is not as the engine builds it. */
export interface How {
  readonly style?: Partial<Style>;
  readonly looks?: readonly string[];
}

export interface Drawer {
  readonly chip: Chip;
  readonly drawing: Drawing;
  /** What of the look can be changed without a new shader. The next picture has what stands here by then. */
  readonly style: { -readonly [part in keyof Style]: Style[part] };
  /** Brings every page that a plan names, and says where each of them stands on the chip. */
  hold(plan: Plan): Promise<Held>;
  /** Draws a plan with all that belongs to it. Somebody who looks at the engine sees what few pictures need a moment later. */
  draw(plan: Plan, held: Held, on: () => GPUTexture, painted?: Painted, follows?: boolean): Promise<void>;
}

/** A page on the chip: its slots, in the order of what it holds, and what a drawing is told of the faces on it. */
interface OnChip {
  readonly slots: readonly number[];
  readonly from: Slots;
  readonly stays?: FacesOfPage & { readonly cover: CoverOnPage; readonly crowds: CrowdsInSlot };
}

/**
 * Builds all that draws, on a chip of its own or on one that is open already. That one builds nothing a second time that
 * another drawing on it has. Pictures can go to the canvas, or to any texture of the same format.
 */
export async function openDrawer(
  canvas: HTMLCanvasElement,
  { style, ...others }: How = {},
  tell: (times: PictureTimes) => void = () => {},
  opened?: Chip,
): Promise<Drawer> {
  // Each drawing keeps count of what it holds on its own.
  const chip = opened ? { ...opened, held: new Map<string, number>() } : await openChip();
  if (!opened) chip.device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
  const format = navigator.gpu.getPreferredCanvasFormat();
  const context = canvas.getContext('webgpu') as GPUCanvasContext;
  context.configure({ device: chip.device, format, viewFormats: [shownAs(format)], alphaMode: 'opaque' });
  const own = { ...NATURAL, ...style };
  const drawing = await buildDrawing(chip, {
    slots: { tiles: 1024, looks: 4096, pictures: 512, climates: 48, heights: 128, stays: 192 },
    format,
    first: canvas,
    ...others,
    style: own,
    tell,
  });
  // Else the first pictures would show a clear sky, and the clouds would come in over the next ones.
  await drawing.whole();
  // The page that was asked for the longest ago stands at the front.
  const here = new Map<PageName, OnChip>();
  /** The pages of samples and of catalogues. They go to the chip only with a picture that shows them. */
  const samples = new Map<PageName, Extract<CookedPage, { readonly specimen: unknown }>>();
  const catalogues = new Map<PageName, Extract<CookedPage, { readonly lights: unknown }>>();
  return {
    chip,
    drawing,
    style: own,
    async hold(plan) {
      const needed = new Set(pagesIn(plan));
      for (const [page, one] of [...here]) {
        if (!needed.has(page)) continue;
        here.delete(page);
        here.set(page, one);
      }
      await bring(
        [...needed].filter((page) => !here.has(page) && !samples.has(page) && !catalogues.has(page)),
        needed,
      );
      await Promise.all(
        [...samples].map(([page, { specimen }]) => {
          return needed.has(page) ? drawing.prepareForSample(page, specimen) : undefined;
        }),
      );
      const first = (page: PageName) => here.get(page)?.slots[0];
      return {
        tile: first,
        picture: first,
        look: (page, grid) => here.get(page)?.slots[grid],
        climate: (page, map) => here.get(page)?.slots[map],
        heights: first,
        stays: first,
        faces: (page) => here.get(page)?.stays,
        cover: (page) => here.get(page)?.stays?.cover,
        crowds: (page) => here.get(page)?.stays?.crowds,
        specimen: (page) => samples.get(page),
        catalogue: (page) => catalogues.get(page)?.lights,
      };
    },
    async draw(plan, held, on, painted, follows) {
      drawing.draw(plan, held, on(), painted, follows);
      // What few pictures ask for is built once one does, and only what was drawn tells of it.
      if (drawing.canDraw(plan)) return;
      await drawing.whole();
      drawing.draw(plan, held, on(), painted, follows);
    },
  };

  /**
   * Fetches pages side by side, and puts them on the chip in the order in which they are named, however they come in. What is
   * read out of a map is rounded another way at another place on the chip. So else a picture would differ from time to time.
   */
  async function bring(pages: readonly PageName[], needed: ReadonlySet<PageName>): Promise<void> {
    const all = await Promise.all(pages.map(async (page) => ({ page, holds: await fetched(page) })));
    for (const { page, holds } of all) {
      if ('specimen' in holds) {
        samples.set(page, holds);
        continue;
      }
      if ('lights' in holds) {
        catalogues.set(page, holds);
        continue;
      }
      const put = written(holds, drawing.pools, (from, many) => roomIn(from, here, many, needed));
      if (put) here.set(page, put);
      // More is written here at once than the open buffers hold, so each page is handed over by itself.
      chip.sending.carry();
      await chip.device.queue.onSubmittedWorkDone();
    }
  }
}

async function fetched(page: PageName): Promise<CookedPage> {
  if (isMade(page)) return (await cookedForm.toMake(page, fileOf))().unpacked;
  return (await cookedForm.content(await fileOf(page), page)).unpacked;
}

async function fileOf(page: PageName): Promise<Uint8Array<ArrayBuffer>> {
  const answer = await fetch(`/pages/${page}`);
  return new Uint8Array(await answer.arrayBuffer());
}

/** Writes what a page holds into the pools of the chip, and says where it stands there. */
function written(
  page: CookedPage,
  { tiles, pictures, looks, climates, heights, stays, faces, solids }: Pools,
  room: (from: Slots, many: number) => readonly number[],
): OnChip | undefined {
  const into = (from: Slots, many = 1) => ({ from, slots: room(from, many) });
  if ('grid' in page) {
    const put = into(tiles.pool.slots);
    tiles.pool.write(put.slots[0] as number, page.grid);
    return put;
  }
  if ('picture' in page) {
    const put = into(pictures.colour.slots);
    pictures.colour.write(put.slots[0] as number, page.picture.colour);
    pictures.ground.write(put.slots[0] as number, page.picture.ground);
    pictures.times.write(put.slots[0] as number, page.picture.times ?? NOTHING_CHANGES);
    return put;
  }
  if ('numbers' in page) {
    const put = into(heights.slots);
    heights.write(put.slots[0] as number, page.numbers);
    return put;
  }
  if ('grids' in page) {
    const put = into(looks.pool.slots, page.grids.length);
    for (const [at, grid] of page.grids.entries()) looks.pool.write(put.slots[at] as number, grid);
    return put;
  }
  if ('climate' in page) {
    const maps = mapsOf(page.climate);
    const put = into(climates.slots, maps.length);
    for (const [at, map] of maps.entries()) climates.write(put.slots[at] as number, map);
    return put;
  }
  if (!('buildings' in page)) return undefined;
  const { buildings, cover: layers, crowds } = page;
  const { seen, many: all, onRoofs, high } = buildings;
  const put = into(stays.slots);
  stays.write(put.slots[0] as number, page.stays.table);
  // Here each page has as many pieces as the fullest one needs. There are no more of these slots than there are blocks.
  const first = (put.slots[0] as number) * ROOM_FOR_FACES.inBlock;
  const pieces = piecesFor(buildings.faces);
  if (pieces > ROOM_FOR_FACES.inBlock) {
    throw new Error(
      `A page of what stands on the ground needs ${pieces} pieces of room for its faces, and has ${ROOM_FOR_FACES.inBlock}. It was cooked by a kit that makes fewer faces of the same things. Cook it again.`,
    );
  }
  faces.write(first, buildings.faces);
  if (buildings.solids.length > 0) solids.write(put.slots[0] as number, buildings.solids);
  const cover = { behind: all, layers };
  return { ...put, stays: { first, pieces, seen, all, onRoofs, high, cover, crowds } };
}

/** Takes so many slots. Where too few are free, pages go out that this picture does not need. */
function roomIn(
  slots: Slots,
  here: Map<PageName, OnChip>,
  many: number,
  needed: ReadonlySet<PageName>,
): readonly number[] {
  for (const [page, theirs] of here) {
    if (slots.free >= many) break;
    if (theirs.from !== slots || needed.has(page)) continue;
    for (const slot of theirs.slots) slots.giveBack(slot);
    here.delete(page);
  }
  return Array.from({ length: many }, () => {
    const slot = slots.take();
    if (slot === undefined) throw new Error('One picture needs more pages than there is room for.');
    return slot;
  });
}

function* pagesIn({ globes, things, lands, stays, samples, catalogue }: Plan): Generator<PageName> {
  const pages = ({ now, next }: Partial<Shown> = {}) => {
    return [now, next?.grid].flatMap((grid) => (isHeld(grid) ? [grid.page] : []));
  };
  for (const { layers, picture } of globes) {
    for (const { tiles } of [...layers, ...(picture ? [picture] : [])]) {
      for (const { shown, behind, meanwhile = [] } of tiles) {
        yield* [shown, behind, ...meanwhile.map((part) => part.shown)].flatMap((one) => pages(one));
      }
    }
  }
  for (const { ball } of things) {
    for (const { faces } of ball?.layers ?? []) yield* faces.flatMap((face) => pages(face));
    if (ball?.climate) yield ball.climate.page;
    if (ball?.coarse) yield ball.coarse.page;
  }
  for (const { tiles } of lands) yield* tiles.flatMap(({ heights }) => (heights ? [heights.page] : []));
  for (const stay of stays) yield* stay.pages.map(({ page }) => page);
  yield* samples?.samples.map(({ page }) => page) ?? [];
  if (catalogue) yield catalogue.page;
}

function isHeld(grid: Grid | undefined): grid is Exclude<Grid, string> {
  return grid !== undefined && typeof grid !== 'string';
}
