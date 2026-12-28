import limits from '../../limits/limits.json' with { type: 'json' };
import type { Size } from '../act/threads.ts';
import { buildDrawing, type Held, type Pools } from '../draw/draw.ts';
import type { AboutChip, Chip } from '../gpu/chip.ts';
import type { Plan } from '../plan/plan.ts';
import { BYTES_A_PIXEL, shownAs } from '../shared/picture.ts';
import { PLACES } from './held.ts';

/** The canvas of the page with a chip behind it, and all that draws there. A lost chip takes it along. */
export interface Screen {
  /** Where the pages stand on the chip. */
  readonly pools: Pools;
  drawnAt(size: Size): Size;
  /** Draws a plan. The page shows it at the end of this turn. */
  draw(plan: Plan, held: Held): void;
}

/** For so many coarse looks there is room. They take 21 MiB. */
const LOOKS = 4096;

/** A picture of so many pixels fits into the memory that the limits give the pictures, with some room to spare. */
const MOST_PIXELS = (0.95 * limits.chipPeaks.globeToTown.picturesMiB * 2 ** 20) / BYTES_A_PIXEL;

/** Builds all that draws on a canvas. A worker takes a while for that, and pages can come meanwhile. */
export async function openScreen(chip: Chip, canvas: HTMLCanvasElement | OffscreenCanvas): Promise<Screen> {
  const context = canvas.getContext('webgpu') as GPUCanvasContext | null;
  if (!context)
    throw new Error('This browser offers WebGPU, and cannot show in a page what is drawn with it.');
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device: chip.device, format, viewFormats: [shownAs(format)], alphaMode: 'opaque' });
  const drawnAt = (size: Size) => within(mostPixels(chip.about), size);
  const first = drawnAt({ across: canvas.width, down: canvas.height });
  const { pools, draw } = await buildDrawing(chip, {
    slots: { tiles: PLACES.tiles, looks: LOOKS, pictures: PLACES.pictures, stays: PLACES.stays },
    format,
    first: { width: first.across, height: first.down },
  });
  return {
    pools,
    drawnAt,
    draw(plan, held) {
      const { across, down } = plan.window;
      // A canvas is wiped when it is given a size. The picture that follows fills it again before anybody sees that.
      if (canvas.width !== across) canvas.width = across;
      if (canvas.height !== down) canvas.height = down;
      draw(plan, held, context.getCurrentTexture());
    },
  };
}

function mostPixels(_: AboutChip): number {
  return MOST_PIXELS;
}

/** A size of the same shape that has no more pixels than this. */
function within(most: number, { across, down }: Size): Size {
  const share = Math.min(1, Math.sqrt(most / (across * down)));
  return { across: Math.max(1, Math.floor(across * share)), down: Math.max(1, Math.floor(down * share)) };
}
