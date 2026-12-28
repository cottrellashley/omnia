import { openChip } from '../../engine/gpu/chip.ts';
import { fixPasses } from '../../engine/gpu/passes.ts';
import { everyPicture } from '../../engine/run/loop.ts';
import type { Start } from '../../engine/run/threads.ts';
import { buildScene, type Held, type SceneName } from './scenes.ts';

/** What the page asks of the thread that draws. The first word opens a scene, and the others come after it. */
export type ToDraws =
  | { readonly open: SceneName; readonly at: number; readonly isPlaying: boolean; readonly isTiny: boolean }
  | { readonly at: number }
  | { readonly isPlaying: boolean }
  | { readonly held: Held }
  /** Nobody looks at the scene any more. */
  | { readonly isOver: true };

/** What the thread tells the page. */
export type FromDraws =
  | { readonly isOpen: true; readonly length?: number }
  /** A picture was drawn that shows this second of the scene, and what that is in words. */
  | { readonly at: number; readonly says?: string }
  | { readonly failed: string };

/**
 * Draws one scene at the pace of the engine, until it is told that this is over. The same code runs in a worker and in
 * the page.
 */
export function draws({ canvas, port }: Start): void {
  let [seconds, isPlaying] = [0, false];
  let held: Held = { round: 0, high: 0, closer: 1 };
  /** Whether something was asked for that is not on the screen yet. */
  let isStale = true;
  let end = () => {};
  const tell = (message: FromDraws) => port.postMessage(message);
  port.onmessage = ({ data }: MessageEvent<ToDraws>) => {
    if ('at' in data) seconds = data.at;
    if ('isPlaying' in data) ({ isPlaying } = data);
    if ('held' in data) ({ held } = data);
    if ('isOver' in data) end();
    isStale = true;
    if ('open' in data) {
      open(data.open, data.isTiny).catch((error) =>
        tell({ failed: error instanceof Error ? error.message : `${error}` }),
      );
    }
  };

  async function open(name: SceneName, isTiny: boolean): Promise<void> {
    const chip = await openChip();
    const { device } = chip;
    device.addEventListener('uncapturederror', ({ error }) => tell({ failed: error.message }));
    const screen = canvas.getContext('webgpu') as GPUCanvasContext;
    const format = navigator.gpu.getPreferredCanvasFormat();
    screen.configure({ device, format, alphaMode: 'opaque' });
    const { width, height } = canvas;
    const scene = await buildScene(name, chip, format, { screen: { width, height }, isTiny });
    const draw = fixPasses(chip, scene.passes, () => {});
    tell({ isOpen: true, ...(scene.length !== undefined && { length: scene.length }) });

    let [last, waiting] = [performance.now(), 0];
    const loop = everyPicture((now) => {
      const gone = Math.min(0.1, Math.max(0, now - last) / 1000);
      last = now;
      if (isPlaying) seconds += gone;
      if (scene.length !== undefined && seconds >= scene.length) seconds = isPlaying ? 0 : scene.length;
      // A chip that has not kept up is given no more, and a picture that would be the same is not drawn again.
      if (waiting > 1 || !(isPlaying || isStale)) return;
      isStale = false;
      scene.show(seconds, held);
      draw(screen.getCurrentTexture());
      const shown = seconds;
      waiting += 1;
      void device.queue.onSubmittedWorkDone().then(() => {
        waiting -= 1;
        tell({ at: shown, ...(scene.says && { says: scene.says(shown) }) });
      });
    });
    end = () => device.destroy();
    void device.lost.then(({ reason, message }) => {
      loop.stop();
      if (reason !== 'destroyed') tell({ failed: `The graphics chip was lost. ${message}` });
    });
  }
}
