import type { PictureTimes } from '../../../engine/gpu/timers.ts';
import type { Plan } from '../../../engine/plan/plan.ts';
import { type Drawer, type How, openDrawer } from '../../../tools/prove/page/drawer.ts';
import { buildPlain } from './plain.ts';

/** What a test can do with the page, from outside the browser. */
export interface DrawingPage {
  /** Draws a plan on the whole page, once every page that it names has been fetched. Tells how long that took. */
  draw(plan: Plan, how?: How): Promise<Drawn>;
  /** Draws a pass of a fixed weight on the same chip, at the same size, and tells how many milliseconds it took. */
  plain(): Promise<number>;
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
let built: { readonly drawer: Drawer; readonly how: string } | undefined;
let plain: ReturnType<typeof buildPlain> | undefined;
let times: PictureTimes | undefined;

globalThis.drawing = {
  async draw(plan, how = {}) {
    const { chip, drawing, hold } = await drawerFor(how);
    const held = await hold(plan);
    const context = canvas.getContext('webgpu') as GPUCanvasContext;
    const start = performance.now();
    drawing.draw(plan, held, context.getCurrentTexture());
    await chip.device.queue.onSubmittedWorkDone();
    const took = performance.now() - start;
    await new Promise(requestAnimationFrame);
    return { took, ...(times && { passes: times }) };
  },
  async plain() {
    if (!built) throw new Error('No picture has been drawn yet, so no chip is open.');
    plain ??= buildPlain(built.drawer.chip.device, canvas);
    return (await plain)();
  },
};

/** What draws the pictures. It is built anew where the last one was built in another way. */
async function drawerFor(how: How): Promise<Drawer> {
  const asked = JSON.stringify(how);
  if (built?.how !== asked) {
    built?.drawer.chip.device.destroy();
    plain = undefined;
    const drawer = await openDrawer(canvas, how, (told) => {
      times = told;
    });
    built = { drawer, how: asked };
  }
  return built.drawer;
}
