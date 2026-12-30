import type { PageName } from '../../contract/pages.ts';
import type { OpenSpecimen } from '../../contract/specimen-page.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Size } from '../act/threads.ts';
import { buildDrawing, type Held, type Pools } from '../draw/draw.ts';
import type { Loops } from '../draw/loops.ts';
import type { Chip } from '../gpu/chip.ts';
import { unlessLost } from '../gpu/keep.ts';
import type { PictureTimes } from '../gpu/timers.ts';
import type { Plan } from '../plan/plan.ts';
import { BYTES_A_PIXEL, shownAs } from '../shared/picture.ts';
import type { Painted } from '../shared/theme.ts';
import { makeEase } from './ease.ts';
import { PLACES } from './held.ts';
import type { Often } from './loop.ts';
import type { TerrainSource } from './terrarium.ts';

/** The canvas of the page with a chip behind it, and all that draws there. A lost chip takes it along. */
export interface Screen {
  /** Where the pages stand on the chip. */
  readonly pools: Pools;
  /** While something moves, a chip that is too slow gets fewer pixels. */
  drawnAt(size: Size, isMoving?: boolean): Size;
  /** How often pictures are to come, by the time that the chip has for as many pixels as the last one had. */
  readonly often: Often;
  /** Told of a picture that came late while something moved. */
  late(): void;
  /**
   * Asked when a picture is due that is to stand for so many refreshes: whether it is left out, because the chip has too many
   * others to work out still.
   */
  leavesOut(refreshes: number): boolean;
  /** Draws a plan in a theme. The page shows it at the end of this turn. `follows` is for one of many, as time or a view moves. */
  draw(plan: Plan, held: Held, painted: Painted, follows?: boolean): void;
  /** Whether the last picture took something over from the one before. At rest it has to be drawn anew. */
  readonly leansBack: boolean;
  /** How the last picture goes on moving on the beat, or nothing where all of it stands still. */
  readonly loops?: Loops | undefined;
  /** Whether all is built that a plan asks for. Once it is, a picture that lacked something has to be drawn anew. */
  canDraw(plan: Plan): boolean;
  /** Whether all is built that the themes of the last picture ask for. Without a word on it, all is. */
  readonly canPaint?: boolean;
  /** Told of each sample of matter that a picture may soon come to. What draws it is built only then, and once. */
  prepareForSample(page: PageName, specimen: OpenSpecimen): void;
  /** Told that a ground close by may soon be seen. */
  prepareForGround(): void;
  /** Whether the last picture had all that its looks are made of, such as clouds. */
  readonly isWhole: boolean;
  /** Some terrain is falling back to coarser data between attempts to load it. */
  readonly terrainDegraded?: boolean;
  /** Whether the same plan would make another picture by now, because more of that is here. */
  readonly hasMore: boolean;
}

/** For so many coarse looks there is room. They take 21 MiB. */
const LOOKS = 4096;

/** A picture of so many pixels fits into the memory that the limits give the pictures, with some room to spare. */
const MOST_PIXELS = (0.95 * limits.chipPeaks.globeToTown.picturesMiB * 2 ** 20) / BYTES_A_PIXEL;

/** Builds all that draws on a canvas. A worker takes a while for that, and pages can come meanwhile. */
export async function openScreen(
  chip: Chip,
  canvas: HTMLCanvasElement | OffscreenCanvas,
  terrain?: TerrainSource,
): Promise<Screen> {
  const context = canvas.getContext('webgpu') as GPUCanvasContext | null;
  if (!context)
    throw new Error('This browser offers WebGPU, and cannot show in a page what is drawn with it.');
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device: chip.device, format, viewFormats: [shownAs(format)], alphaMode: 'opaque' });
  const ease = makeEase();
  let last = { pixels: 0, isUnderWay: false };
  const drawnAt = (size: Size, isMoving = false) => {
    const best = within(MOST_PIXELS, size);
    return isMoving ? within(ease.pixelsOf(best.across * best.down), best) : best;
  };
  const queue = queueOn(chip);
  /** Whether the picture that is due is left out, and whether the one before it was. After that one no picture is late. */
  let [isLeftOut, wasLeftOut] = [false, false];
  const clock = clockFor(chip, (lasted, pixels) => ease.took(lasted, pixels, performance.now()));
  const first = drawnAt({ across: canvas.width, down: canvas.height });
  const drawing = await buildDrawing(chip, {
    ...(terrain && { terrain }),
    slots: {
      tiles: PLACES.tiles,
      looks: LOOKS,
      pictures: PLACES.pictures,
      // There is room for all the maps that one page holds.
      climates: limits.line.climate.atMostMaps,
      heights: PLACES.heights,
      stays: PLACES.stays,
    },
    format,
    first: { width: first.across, height: first.down },
    tell: clock.tell,
    watch: (work) => void unlessLost(chip, work),
  });
  const prepared = new Set<PageName>();
  return {
    pools: drawing.pools,
    drawnAt,
    get often() {
      return last.isUnderWay ? ease.often : ease.oftenAtRest;
    },
    late: () => {
      if (!wasLeftOut) ease.late(performance.now());
    },
    leavesOut(refreshes) {
      const isAtRest = !last.isUnderWay;
      const now = performance.now();
      const { waiting } = queue;
      const leavesOut = ease.leavesOut({
        waiting,
        waitedFor: queue.waitedFor(now),
        refreshes,
        now,
        isAtRest,
      });
      [isLeftOut, wasLeftOut] = [leavesOut, isLeftOut];
      return leavesOut;
    },
    canDraw: drawing.canDraw,
    get canPaint() {
      return drawing.canPaint;
    },
    prepareForSample(page, specimen) {
      if (prepared.has(page)) return;
      prepared.add(page);
      void unlessLost(chip, drawing.prepareForSample(page, specimen));
    },
    prepareForGround: drawing.prepareForGround,
    get loops() {
      return drawing.loops;
    },
    get terrainDegraded() {
      return drawing.terrainDegraded === true;
    },
    get isWhole() {
      return drawing.isWhole;
    },
    get hasMore() {
      return drawing.hasMore;
    },
    get leansBack() {
      return drawing.leansBack;
    },
    draw(plan, held, painted, follows = false) {
      const { across, down } = plan.window;
      // A canvas is wiped when it is given a size. The picture that follows fills it again before anybody sees that.
      if (canvas.width !== across) canvas.width = across;
      if (canvas.height !== down) canvas.height = down;
      drawing.draw(plan, held, context.getCurrentTexture(), painted, follows);
      const { quality } = plan.window;
      const pixels = quality.across * quality.down;
      const counts = follows && last.isUnderWay;
      // While nothing moves, a chip slows down to save power. It then takes several times as long for a picture, and also for
      // the first one of a move. That says nothing of how long the next one will take.
      queue.add(performance.now());
      clock.drew(pixels, counts);
      last = { pixels, isUnderWay: follows };
    },
  };
}

/** The pictures that were handed over to a chip and that it is not done with. */
function queueOn({ device }: Chip): {
  readonly waiting: number;
  /** For how long the first of them has waited, in milliseconds. */
  waitedFor(now: number): number;
  add(now: number): void;
} {
  const handedOver: number[] = [];
  const done = () => {
    handedOver.shift();
  };
  return {
    get waiting() {
      return handedOver.length;
    },
    waitedFor: (now) => now - (handedOver[0] ?? now),
    add(now) {
      handedOver.push(now);
      device.queue.onSubmittedWorkDone().then(done, done);
    },
  };
}

/** Says how long the chip took for each picture, and how many pixels that one had. Nothing waits for it. */
interface Clock {
  readonly tell: (times: PictureTimes) => void;
  /** Called after each picture that was handed over. `counts` says whether its time says anything of the chip. */
  drew(pixels: number, counts: boolean): void;
}

/** So many pictures are remembered until their times come. A picture whose time never comes is forgotten. */
const REMEMBERED = 16;

function clockFor({ about, device }: Chip, took: (lasted: number, pixels: number) => void): Clock {
  const pixelsOf = new Map<number, number>();
  let count = 0;
  let isUnderWay = false;
  return {
    tell({ picture, whole }) {
      const pixels = pixelsOf.get(picture);
      pixelsOf.delete(picture);
      if (pixels !== undefined) took(whole, pixels);
    },
    drew(pixels, counts) {
      count += 1;
      if (about.hasTimer) {
        if (counts) pixelsOf.set(count, pixels);
        pixelsOf.delete(count - REMEMBERED);
        return;
      }
      // Without a timer it is the time until the chip says that it is done. That is a little too long.
      if (isUnderWay || !counts) return;
      isUnderWay = true;
      const from = performance.now();
      const done = () => {
        isUnderWay = false;
      };
      device.queue.onSubmittedWorkDone().then(() => {
        done();
        took(performance.now() - from, pixels);
      }, done);
    },
  };
}

/** A size of the same shape that has no more pixels than this. */
function within(most: number, { across, down }: Size): Size {
  const share = Math.min(1, Math.sqrt(most / (across * down)));
  return { across: Math.max(1, Math.floor(across * share)), down: Math.max(1, Math.floor(down * share)) };
}
