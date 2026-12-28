import { openChip } from '../../../engine/gpu/chip.ts';
import type { Start } from '../../../engine/run/threads.ts';
import limits from '../../../limits/limits.json' with { type: 'json' };
import { openScreen } from '../bench.ts';
import { type Stretch, toShared } from '../clock.ts';
import { film } from '../film.ts';
import { type Rhythm, shown } from '../pictures.ts';
import { buildLooks } from '../shapes/looks.ts';
import { fetchesHere } from './line.ts';

/** What the page asks of the thread that draws. */
export interface FirstWanted {
  readonly isTiny: boolean;
  readonly rhythm: Rhythm;
}

/** When the first picture was seen, and when files were on their way, on the clock that every thread shares. */
export type FirstDrawn =
  { readonly seen: number; readonly fetches: readonly Stretch[] } | { readonly failed: string };

/** Makes one first picture from nothing. The same code runs in a worker and in the page. */
export function drawFirst({ canvas, port }: Start): void {
  const tell = (drawn: FirstDrawn) => port.postMessage(drawn);
  port.onmessage = ({ data }: MessageEvent<FirstWanted>) => {
    void draw(canvas, data).then(tell, (error) => {
      tell({ failed: error instanceof Error ? error.message : String(error) });
    });
  };
}

async function draw(canvas: Start['canvas'], { isTiny, rhythm }: FirstWanted): Promise<FirstDrawn> {
  const chip = await openChip();
  const wrong: string[] = [];
  chip.device.addEventListener('uncapturederror', ({ error }) => wrong.push(error.message));
  const { screen, format } = openScreen(chip, canvas);
  const looks = await buildLooks(chip, format, isTiny ? 2 : limits.trials.first.shaders);
  const pictures = await film({ chip, screen }, { passes: [looks], enough: (drawn) => drawn > 0 });
  // The chip tells of a mistake no later than of the work that comes after it.
  await chip.device.queue.onSubmittedWorkDone();
  // The next page of this kind finds the chip as empty as this one did.
  chip.device.destroy();
  if (wrong.length > 0) throw new Error(`The chip was asked for something wrong. ${wrong[0]}`);
  const [seen] = shown(pictures, rhythm);
  if (seen === undefined) throw new Error('No picture was drawn.');
  return { seen: toShared(seen.at), fetches: fetchesHere() };
}
