import { startInPage, startInWorker } from '../../../engine/run/threads.ts';
import { type Asked, type Happened, runBall } from './run.ts';

/** What a test can do with the page, from outside the browser. */
export interface BallPage {
  loseTheChip(): void;
  /** Everything that happened since this was last asked, in its order. */
  whatHappened(): Promise<readonly Happened[]>;
}

declare global {
  var ball: BallPage;
}

const canvas = document.querySelector('canvas') as HTMLCanvasElement;
canvas.width = innerWidth;
canvas.height = innerHeight;

/** The one setting: ?thread=page draws from the page, and anything else from a worker. */
const port =
  new URLSearchParams(location.search).get('thread') === 'page'
    ? startInPage(canvas, runBall)
    : startInWorker(canvas, new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }));

globalThis.ball = {
  loseTheChip: () => ask('lose the chip'),
  whatHappened: () => {
    ask('what happened');
    return new Promise((answer) => {
      port.onmessage = ({ data }: MessageEvent<Happened[]>) => answer(data);
    });
  },
};

function ask(what: Asked): void {
  port.postMessage(what);
}
