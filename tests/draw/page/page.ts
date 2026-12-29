import type { PictureTimes } from '../../../engine/gpu/timers.ts';
import type { Plan } from '../../../engine/plan/plan.ts';
import type { Painted } from '../../../engine/shared/theme.ts';
import { type How as Built, type Drawer, openDrawer } from '../../../tools/prove/page/drawer.ts';
import { buildPlain } from './plain.ts';

/** What a test can do with the page, from outside the browser. */
export interface DrawingPage {
  /** Draws a plan on the whole page, once every page that it names has been fetched. Tells how long that took. */
  draw(plan: Plan, how?: How): Promise<Drawn>;
  /** Draws a pass of a fixed weight on the same chip, at the same size, and tells how many milliseconds it took. */
  plain(): Promise<number>;
}

/** How a picture is drawn, where that is not as the engine draws it: how its drawing is built, and what it is painted in. */
export interface How extends Built {
  readonly theme?: Painted;
  /** Whether it is one of many, as while something moves. Without it, a view stands. */
  readonly follows?: boolean;
  /** Whether the engine expects a ground close by soon. */
  readonly isGroundNear?: boolean;
}

export interface Drawn {
  /** Between handing the work over and the chip being done with it, in milliseconds. */
  readonly took: number;
  readonly passes?: PictureTimes;
  /** What the drawing holds on the chip after it, by name, in bytes. */
  readonly held: Readonly<Record<string, number>>;
}

declare global {
  var drawing: DrawingPage;
}

const canvas = document.querySelector('canvas') as HTMLCanvasElement;
/** What draws, by how it was built. All of it is on one chip, which builds no shader twice. */
const drawers = new Map<string, Drawer>();
let plain: ReturnType<typeof buildPlain> | undefined;
let times: PictureTimes | undefined;

globalThis.drawing = {
  async draw(plan, { theme, follows, isGroundNear, ...how } = {}) {
    fitToWindow();
    const { chip, drawing, hold } = await drawerFor(how);
    const held = await hold(plan);
    const context = canvas.getContext('webgpu') as GPUCanvasContext;
    if (isGroundNear) drawing.prepareForGround();
    const start = performance.now();
    drawing.draw(plan, held, context.getCurrentTexture(), theme, follows);
    await chip.device.queue.onSubmittedWorkDone();
    const took = performance.now() - start;
    await new Promise(requestAnimationFrame);
    return { took, ...(times && { passes: times }), held: Object.fromEntries(chip.held) };
  },
  async plain() {
    const [any] = drawers.values();
    if (!any) throw new Error('No picture has been drawn yet, so no chip is open.');
    plain ??= buildPlain(any.chip.device, canvas);
    return (await plain)();
  },
};

/** What draws the pictures. It is built where none has been built in this way yet. */
async function drawerFor(how: Built): Promise<Drawer> {
  const asked = JSON.stringify(how);
  const [any] = drawers.values();
  const tell = (told: PictureTimes) => {
    times = told;
  };
  const drawer = drawers.get(asked) ?? (await openDrawer(canvas, how, tell, any?.chip));
  drawers.set(asked, drawer);
  return drawer;
}

/** The page may be handed on to a test whose window has another size. */
function fitToWindow(): void {
  if (canvas.width === innerWidth && canvas.height === innerHeight) return;
  [canvas.width, canvas.height] = [innerWidth, innerHeight];
  plain = undefined;
}
