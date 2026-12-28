import { keepChip } from '../../engine/gpu/keep.ts';
import { fixPasses } from '../../engine/gpu/passes.ts';
import { everyRefresh } from '../../engine/run/loop.ts';
import { openScreen } from './bench.ts';
import { buildWall } from './shapes/tiles.ts';

/** How many pictures are drawn before the chip is taken away. */
const BEFORE = 20;

/**
 * Takes the chip away under a running picture. Gives back how long it took from having a chip again to having the
 * picture again, in milliseconds.
 */
export function loseChip(canvas: HTMLCanvasElement | OffscreenCanvas, givenUp: AbortSignal): Promise<number> {
  return new Promise((answer, fail) => {
    let [chips, drawn, gotAt] = [0, 0, 0];
    const kept = keepChip(
      async (chip) => {
        chips += 1;
        gotAt = performance.now();
        const { screen, format } = openScreen(chip, canvas);
        const draw = fixPasses(chip, [(await buildWall(chip, format)).pass], () => {});
        return () => {
          draw(screen.getCurrentTexture());
          return chip.device.queue.onSubmittedWorkDone();
        };
      },
      (notice) => {
        if (notice.chip === 'missing' || notice.chip === 'misused') stop(() => fail(new Error(notice.why)));
      },
    );
    const loop = everyRefresh(() => {
      const done = kept.built?.();
      if (done === undefined) return;
      drawn += 1;
      if (chips > 1) void done.then(() => stop(() => answer(performance.now() - gotAt)));
      else if (drawn === BEFORE) kept.lose();
    });
    givenUp.addEventListener('abort', () => stop(() => fail(new Error('It was given up.'))));
    function stop(then: () => void): void {
      loop.stop();
      kept.close();
      then();
    }
  });
}
