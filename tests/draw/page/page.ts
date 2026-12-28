import type { PageName } from '../../../contract/pages.ts';
import { buildDrawing, type Drawing } from '../../../engine/draw/draw.ts';
import { type Chip, openChip } from '../../../engine/gpu/chip.ts';
import type { PictureTimes } from '../../../engine/gpu/timers.ts';
import { type CookedPage, cookedForm } from '../../../engine/load/fetcher/cooked.ts';
import type { Grid, Plan, Shown } from '../../../engine/plan/plan.ts';
import { NATURAL, type Style } from '../../../engine/shared/finish.ts';
import { shownAs } from '../../../engine/shared/picture.ts';
import type { CoverOnPage } from '../../../engine/stages/ground/cover.ts';
import type { FacesOfPage } from '../../../engine/stages/ground/faces.ts';
import { buildPlain } from './plain.ts';

/** What a test can do with the page, from outside the browser. */
export interface DrawingPage {
  /** Draws a plan on the whole page, once every page that it names has been fetched. Tells how long that took. */
  draw(plan: Plan, how?: How): Promise<Drawn>;
  /** Draws a pass of a fixed weight on the same chip, at the same size, and tells how many milliseconds it took. */
  plain(): Promise<number>;
}

/** How a drawing is built, where that is not as the engine builds it. */
export interface How {
  readonly style?: Partial<Style>;
  readonly looks?: readonly string[];
}

export interface Drawn {
  /** Between handing the work over and the chip being done with it, in milliseconds. */
  readonly took: number;
  readonly passes?: PictureTimes;
}

declare global {
  var drawing: DrawingPage;
}

const canvas = document.querySelector('canvas') as HTMLCanvasElement;
canvas.width = innerWidth;
canvas.height = innerHeight;
let chip: Chip | undefined;
let built: { readonly drawing: Drawing; readonly how: string } | undefined;
let plain: ReturnType<typeof buildPlain> | undefined;
let times: PictureTimes | undefined;
const tiles = new Map<PageName, number>();
const pictures = new Map<PageName, number>();
const looks = new Map<string, number>();
const heights = new Map<PageName, number>();
const stays = new Map<PageName, FacesOfPage & { readonly slot: number; readonly cover: CoverOnPage }>();
const specimens = new Map<PageName, Extract<CookedPage, { readonly specimen: unknown }>>();

globalThis.drawing = {
  async draw(plan, { style, ...others } = {}) {
    const how = JSON.stringify({ style, ...others });
    if (built?.how !== how) {
      chip?.device.destroy();
      chip = await openChip();
      chip.device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
      const context = canvas.getContext('webgpu') as GPUCanvasContext;
      const format = navigator.gpu.getPreferredCanvasFormat();
      context.configure({
        device: chip.device,
        format,
        viewFormats: [shownAs(format)],
        alphaMode: 'opaque',
      });
      const drawing = await buildDrawing(chip, {
        slots: { tiles: 1024, looks: 4096, pictures: 512, heights: 128, stays: 192 },
        format,
        first: canvas,
        ...others,
        style: { ...NATURAL, ...style },
        tell(told) {
          times = told;
        },
      });
      for (const held of [tiles, pictures, looks, heights, stays]) held.clear();
      built = { drawing, how };
      plain = undefined;
    }
    const { drawing } = built;
    const standing = plan.stays.flatMap(({ pages }) => pages);
    const raised = plan.lands.flatMap(({ tiles }) => tiles.flatMap(({ heights }) => heights ?? []));
    const within = plan.samples?.samples ?? [];
    await Promise.all(
      [...gridsIn(plan), ...raised, ...standing, ...within].map(({ page }) => hold(page, drawing)),
    );
    if (plan.samples) await drawing.prepareForSamples();
    const held = {
      tile: (page: PageName) => tiles.get(page),
      picture: (page: PageName) => pictures.get(page),
      look: (page: PageName, grid: number) => looks.get(`${page} ${grid}`),
      heights: (page: PageName) => heights.get(page),
      stays: (page: PageName) => stays.get(page)?.slot,
      faces: (page: PageName) => stays.get(page),
      cover: (page: PageName) => stays.get(page)?.cover,
      specimen: (page: PageName) => specimens.get(page),
    };
    const context = canvas.getContext('webgpu') as GPUCanvasContext;
    const start = performance.now();
    drawing.draw(plan, held, context.getCurrentTexture());
    await chip?.device.queue.onSubmittedWorkDone();
    const took = performance.now() - start;
    await new Promise(requestAnimationFrame);
    return { took, ...(times && { passes: times }) };
  },
  async plain() {
    if (!chip) throw new Error('No picture has been drawn yet, so no chip is open.');
    plain ??= buildPlain(chip.device, canvas);
    return (await plain)();
  },
};

/** Fetches a page and puts what it holds into the pools. */
async function hold(page: PageName, drawing: Drawing): Promise<void> {
  const isHere = [tiles, pictures, heights, stays, specimens].some((held) => held.has(page));
  if (isHere || looks.has(`${page} 0`)) return;
  const answer = await fetch(`/pages/${page}`);
  const { unpacked: value } = await cookedForm.content(new Uint8Array(await answer.arrayBuffer()), page);
  if ('specimen' in value) {
    specimens.set(page, value);
    return;
  }
  const chipOpen = chip as Chip;
  if ('grid' in value) {
    if (tiles.has(page)) return;
    const slot = drawing.pools.tiles.pool.slots.take() as number;
    drawing.pools.tiles.pool.write(slot, value.grid);
    tiles.set(page, slot);
  } else if ('picture' in value) {
    if (pictures.has(page)) return;
    const { colour, ground } = drawing.pools.pictures;
    const slot = colour.slots.take() as number;
    colour.write(slot, value.picture.colour);
    ground.write(slot, value.picture.ground);
    pictures.set(page, slot);
  } else if ('numbers' in value) {
    if (heights.has(page)) return;
    const slot = drawing.pools.heights.slots.take() as number;
    drawing.pools.heights.write(slot, value.numbers);
    heights.set(page, slot);
  } else if ('buildings' in value) {
    if (stays.has(page)) return;
    const { pools } = drawing;
    const { faces, solids, seen, many, high } = value.buildings;
    const slot = pools.stays.slots.take() as number;
    pools.stays.write(slot, value.stays.table);
    pools.faces.write(slot, faces);
    pools.solids.write(slot, solids);
    stays.set(page, { slot, seen, all: many, high, cover: { behind: many, layers: value.cover } });
  } else if ('grids' in value) {
    if (looks.has(`${page} 0`)) return;
    for (const [at, grid] of value.grids.entries()) {
      const slot = drawing.pools.looks.pool.slots.take() as number;
      drawing.pools.looks.pool.write(slot, grid);
      looks.set(`${page} ${at}`, slot);
    }
  }
  // More is written here at once than the open buffers hold, so each page is handed over by itself.
  chipOpen.sending.carry();
  await chipOpen.device.queue.onSubmittedWorkDone();
}

function* gridsIn({ globes, things }: Plan): Generator<Exclude<Grid, string>> {
  const shown = function* (one: Shown | undefined) {
    for (const grid of [one?.now, one?.next?.grid]) if (grid && typeof grid !== 'string') yield grid;
  };
  const seen = new Set<string>();
  const all = [
    ...globes.flatMap(({ layers, picture }) =>
      [...layers, ...(picture ? [picture] : [])].flatMap(({ tiles }) =>
        tiles.flatMap((one) => [one.shown, one.behind]),
      ),
    ),
    ...things.flatMap(({ ball }) => ball?.layers.flatMap(({ faces }) => faces) ?? []),
  ];
  for (const one of all) {
    for (const grid of shown(one)) {
      if (seen.has(grid.page)) continue;
      seen.add(grid.page);
      yield grid;
    }
  }
}
