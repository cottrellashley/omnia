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

/** The one setting: ?thread=page draws from the page, and anything else from a worker. */
const isInPage = new URLSearchParams(location.search).get('thread') === 'page';
const happened: Happened[] = [];
let port = start(document.querySelector('canvas') as HTMLCanvasElement);

function start(canvas: HTMLCanvasElement): MessagePort {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  if (isInPage) return hear(startInPage(canvas, runBall), () => {});
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  return hear(startInWorker(canvas, worker), () => {
    // After a breakdown of the graphics process no refresh comes to this worker, and its canvas stays empty (D-0051).
    worker.terminate();
    const fresh = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(fresh);
    port = start(fresh);
  });
}

/** Writes down all that the thread tells. */
function hear(port: MessagePort, onLost: () => void): MessagePort {
  port.onmessage = ({ data }: MessageEvent<Happened>) => {
    happened.push(data);
    if ('chip' in data && data.chip === 'lost') onLost();
  };
  return port;
}

globalThis.ball = {
  loseTheChip: () => port.postMessage('lose the chip' satisfies Asked),
  async whatHappened() {
    await new Promise(requestAnimationFrame);
    return happened.splice(0);
  },
};
