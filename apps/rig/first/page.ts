import { startInPage, startInWorker } from '../../../engine/act/threads.ts';
import { toShared } from '../clock.ts';
import { askedOf, tellRig } from '../frames.ts';
import { covered, fetchesHere } from './line.ts';
import { drawFirst, type FirstDrawn, type FirstWanted } from './picture.ts';

/*
 * The page of the trial "A first picture from cold". The rig opens it again and again, each time in a new frame. It
 * makes one picture from nothing, and tells the rig how long that took.
 */

/** What this page tells the rig, in milliseconds. */
export interface FirstTold {
  /** From the opening of the page until its picture was seen. */
  readonly whole: number;
  /** How much of that time some file was on its way. */
  readonly line: number;
}

const { thread, isTiny, rhythm } = askedOf(location.search);
const canvas = document.querySelector('canvas') as HTMLCanvasElement;
canvas.width = canvas.clientWidth * devicePixelRatio;
canvas.height = canvas.clientHeight * devicePixelRatio;

const askedForWorker = performance.now();
const port = thread === 'page' ? startInPage(canvas, drawFirst) : startInWorker(canvas, newWorker());
port.onmessage = ({ data }: MessageEvent<FirstDrawn>) => {
  if ('failed' in data) return tellRig(data);
  const { seen, fetches } = data;
  const told: FirstTold = {
    whole: seen - toShared(0),
    line: covered([...fetchesHere(askedForWorker), ...fetches], seen),
  };
  tellRig(told);
};
port.postMessage({ isTiny, rhythm } satisfies FirstWanted);

function newWorker(): Worker {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onerror = ({ message }) => tellRig({ failed: `The worker broke. ${message ?? ''}` });
  return worker;
}
