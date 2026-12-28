import type { Start } from '../act/threads.ts';

/** Called in a worker: runs the engine once the page has started it. */
export function whenStarted<Opening = Start>(run: (start: Opening) => void): void {
  addEventListener('message', ({ data }: MessageEvent<Opening>) => run(data), { once: true });
}
