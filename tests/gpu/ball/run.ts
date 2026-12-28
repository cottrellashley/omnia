import { buildBall } from '../../../engine/gpu/ball.ts';
import { type ChipNotice, keepChip } from '../../../engine/gpu/keep.ts';
import type { PictureTimes } from '../../../engine/gpu/timers.ts';
import { everyRefresh } from '../../../engine/run/loop.ts';
import type { Start } from '../../../engine/run/threads.ts';

/** What the page can ask of the ball. */
export type Asked = 'lose the chip' | 'what happened';

/** One thing that happened. A picture is told of by the instant it was drawn at, in milliseconds. */
export type Happened = ChipNotice | { readonly drawn: number } | { readonly timed: PictureTimes };

/** Draws the ball at every refresh. The same code runs in a worker and in the page. */
export function runBall({ canvas, port }: Start): void {
  let happened: Happened[] = [];
  const kept = keepChip(
    (chip) => buildBall(chip, canvas, (timed) => happened.push({ timed })),
    (notice) => happened.push(notice),
  );
  everyRefresh(() => {
    if (kept.built === undefined) return;
    kept.built();
    happened.push({ drawn: performance.now() });
  });
  port.onmessage = ({ data }: MessageEvent<Asked>) => {
    if (data === 'lose the chip') return kept.lose();
    port.postMessage(happened);
    happened = [];
  };
}
