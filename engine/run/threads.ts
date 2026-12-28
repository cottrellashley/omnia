import type { Start } from '../act/threads.ts';

/** Called in a worker: runs the engine once the page has started it. */
export function whenStarted(run: (start: Start) => void): void {
  addEventListener('message', ({ data }: MessageEvent<Start>) => run(data), { once: true });
}
