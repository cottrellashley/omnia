import type { Theme } from '../../../contract/theme.ts';
import type { Plan } from '../../../engine/plan/plan.ts';
import { shownAs } from '../../../engine/shared/picture.ts';
import { type Disc, type Jump, jumpBetween, lightFrom, type Pixels } from '../compare.ts';
import { type Drawer, type How, openDrawer } from './drawer.ts';

/** What can be asked of the page from outside the browser. */
export interface ProvingPage {
  /** Opens a chip and builds all that draws. */
  open(how?: How): Promise<void>;
  /**
   * Draws two plans of one view, both with their ground in one theme, and says how far the two pictures are apart. Nothing
   * of it is seen on the page.
   */
  compare(one: Plan, other: Plan, discs: readonly Disc[], theme?: Theme): Promise<Compared>;
  /** Both pictures and eight times their difference, side by side, as a file in PNG that is written in base 64. */
  show(one: Plan, other: Plan, theme?: Theme): Promise<string>;
  /** One picture, as a file in the same form. */
  picture(plan: Plan): Promise<string>;
}

export interface Compared {
  readonly jump: Jump;
  /** How much light comes from each of the discs, in the one picture and in the other. */
  readonly light: readonly (readonly [one: number, other: number])[];
}

declare global {
  var proving: ProvingPage;
}

const canvas = document.querySelector('canvas') as HTMLCanvasElement;
canvas.width = innerWidth;
canvas.height = innerHeight;
let drawer: Drawer | undefined;

globalThis.proving = {
  async open(how) {
    drawer = await openDrawer(canvas, how);
  },
  async compare(one, other, discs, theme) {
    const [before, after] = [await pixelsOf(one, theme), await pixelsOf(other, theme)];
    return {
      jump: jumpBetween(before, after),
      light: discs.map((disc) => [lightFrom(before, disc), lightFrom(after, disc)] as const),
    };
  },
  async show(one, other, theme) {
    const [before, after] = [await pixelsOf(one, theme), await pixelsOf(other, theme)];
    const apart = before.bytes.map((byte, at) =>
      at % 4 === 3 ? 255 : 8 * Math.abs(byte - (after.bytes[at] ?? 0)),
    );
    return fileOf([before.bytes, after.bytes, apart], before);
  },
  async picture(plan) {
    const pixels = await pixelsOf(plan);
    return fileOf([pixels.bytes], pixels);
  },
};

/** Pictures of one size side by side, as a file in PNG that is written in base 64. */
function fileOf(pictures: readonly Pixels['bytes'][], { across, down }: Pixels): string {
  const sheet = document.createElement('canvas');
  [sheet.width, sheet.height] = [pictures.length * across, down];
  const context = sheet.getContext('2d') as CanvasRenderingContext2D;
  for (const [at, bytes] of pictures.entries()) {
    context.putImageData(new ImageData(new Uint8ClampedArray(bytes), across, down), at * across, 0);
  }
  return sheet.toDataURL('image/png').split(',')[1] ?? '';
}

/** Draws a plan where nobody sees it, and reads the picture back. */
async function pixelsOf(plan: Plan, theme?: Theme): Promise<Pixels> {
  if (!drawer) throw new Error('No chip has been opened yet.');
  const { chip, draw, hold } = drawer;
  const { device } = chip;
  const held = await hold(plan);
  const format = navigator.gpu.getPreferredCanvasFormat();
  const { width: across, height: down } = canvas;
  const texture = device.createTexture({
    label: 'a picture that is read back',
    size: [across, down],
    format,
    viewFormats: [shownAs(format)],
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  });
  // The chip writes each row from a place that divides by 256.
  const row = 256 * Math.ceil((4 * across) / 256);
  const buffer = device.createBuffer({
    label: 'a picture that is read back',
    size: row * down,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });
  await draw(plan, held, () => texture, theme);
  const commands = device.createCommandEncoder();
  commands.copyTextureToBuffer({ texture }, { buffer, bytesPerRow: row }, [across, down]);
  device.queue.submit([commands.finish()]);
  await buffer.mapAsync(GPUMapMode.READ);
  const read = new Uint8Array(buffer.getMappedRange());
  const bytes = new Uint8ClampedArray(4 * across * down);
  // Some screens want blue first.
  const [red, blue] = format === 'bgra8unorm' ? [2, 0] : [0, 2];
  for (let y = 0; y < down; y += 1) {
    for (let x = 0; x < across; x += 1) {
      const [from, to] = [y * row + 4 * x, 4 * (y * across + x)];
      bytes[to] = read[from + red] ?? 0;
      bytes[to + 1] = read[from + 1] ?? 0;
      bytes[to + 2] = read[from + blue] ?? 0;
      bytes[to + 3] = 255;
    }
  }
  buffer.destroy();
  texture.destroy();
  return { across, down, bytes };
}
