import limits from '../../../limits/limits.json' with { type: 'json' };
import { amount } from '../bench.ts';
import { film } from '../film.ts';
import { smoothnessOf } from '../pictures.ts';
import { heightAt } from '../shapes/heights.ts';
import { buildWall } from '../shapes/tiles.ts';
import { spreadOf } from '../spread.ts';
import type { Trial } from './trial.ts';
import type { Unpacked } from './unpacker.ts';

/** How long a packed page is away in another worker, while pictures go on being drawn. */
export const unpacking: Trial = async (bench) => {
  const { pass } = await buildWall(bench.chip, bench.format);
  const { packed, bytes } = await plainPage(1024 * amount(bench, limits.trials.unpacking.packedKiB, 8));
  const worker = new Worker(new URL('./unpacker.ts', import.meta.url), { type: 'module' });
  const [away, unpacked]: [number[], number[]] = [[], []];
  let isDone = false;
  const sending = (async () => {
    // The first ones are not counted, because the worker is still starting.
    for (let page = -2; page < amount(bench, 60, 1); page += 1) {
      const from = performance.now();
      const answer = await unpack(worker, packed.slice(0));
      if (answer.page.byteLength !== bytes) throw new Error('A page came back with another length.');
      if (page < 0) continue;
      away.push(performance.now() - from);
      unpacked.push(answer.ms);
    }
  })().finally(() => {
    isDone = true;
    worker.terminate();
  });
  const [pictures] = await Promise.all([
    film(bench, { passes: [pass], enough: (drawn) => isDone && drawn > 2 }),
    sending,
  ]);
  const { middle } = spreadOf(unpacked);
  return {
    ms: spreadOf(away),
    also: {
      'KiB in a packed page': packed.byteLength / 1024,
      'KiB in the same page unpacked': bytes / 1024,
      'MB of packed pages that one worker unpacks in a second': packed.byteLength / 1000 / middle,
      'ms between two pictures at most, while pages were unpacked': smoothnessOf(pictures, bench.rhythm)
        .interval.most,
    },
  };
};

function unpack(worker: Worker, packed: ArrayBuffer): Promise<Unpacked> {
  return new Promise((answer, fail) => {
    worker.onmessage = ({ data }: MessageEvent<Unpacked>) => answer(data);
    worker.onerror = ({ message }) => fail(new Error(`The worker that unpacks broke: ${message}`));
    worker.postMessage(packed, [packed]);
  });
}

/** A page of plain heights with a little roughness, packed to about so many bytes. */
async function plainPage(bytes: number): Promise<{ packed: ArrayBuffer; bytes: number }> {
  const page = (length: number) => {
    let rough = 1;
    return Uint8Array.from({ length }, (_, at) => {
      rough = (rough * 48_271) % 2_147_483_647;
      return 240 * heightAt((at % 256) / 256, Math.floor(at / 256) / 256) + (rough % 12);
    });
  };
  const sample = await pack(page(2 * bytes));
  const length = Math.round((2 * bytes * bytes) / sample.byteLength);
  return { packed: await pack(page(length)), bytes: length };
}

function pack(page: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  return new Response(
    new Blob([page]).stream().pipeThrough(new CompressionStream('deflate-raw')),
  ).arrayBuffer();
}
