import { hashOf } from '../../../contract/pages.ts';
import limits from '../../../limits/limits.json' with { type: 'json' };
import { amount } from '../bench.ts';
import { film } from '../film.ts';
import { smoothnessOf } from '../pictures.ts';
import { type PackedPage, packGround, type UnpackedGround } from '../shapes/page-of-ground.ts';
import { buildWall } from '../shapes/tiles.ts';
import { spreadOf } from '../spread.ts';
import type { Handed, HandedBack } from './ground-unpacker.ts';
import GroundUnpacker from './ground-unpacker.ts?worker&inline';
import type { Trial } from './trial.ts';

/** The hash of the heights in each of the plain pages. They were worked out beforehand, with another reader of AVIF. */
const HEIGHTS = [
  'c8c72e72db069c0f4878b70fb96c2e03',
  '6d14fe023584feed3c239f5fa0053cfc',
  '3117363fdfc57f33782be4b0b1ad63aa',
  'da20cb4f900c8f7551758e8239c2f513',
];

/** How long it takes until all the ground of a picture is unpacked, while pictures go on being drawn. */
export const ground: Trial = async (bench) => {
  const { pass } = await buildWall(bench.chip, bench.format);
  const { workers, pages } = limits.trials.ground;
  const packed = await packGround();
  const unpackers = Array.from({ length: workers }, startUnpacker);
  /** So many pages, one of the packed ones after another. Each is a copy, because a page is given away. */
  const pagesOf = (count: number): PackedPage[] => {
    return Array.from({ length: count }, (_, at) => {
      const { name, bytes } = packed[at % packed.length] as PackedPage;
      return { name, bytes: bytes.slice(0) };
    });
  };
  const unpack = (page: PackedPage, at: number) => (unpackers[at % workers] as Unpacker).unpack(page);
  const [together, alone]: [number[], number[]] = [[], []];
  let isDone = false;
  const unpacking = (async () => {
    await compare(await Promise.all(pagesOf(packed.length).map(unpack)));
    // The first ones are not counted, because the workers are still getting going.
    for (let go = -2; go < amount(bench, 40, 1); go += 1) {
      const all = pagesOf(amount(bench, pages, 8));
      const from = performance.now();
      await Promise.all(all.map(unpack));
      if (go >= 0) together.push(performance.now() - from);
    }
    for (const page of pagesOf(amount(bench, 100, 4))) {
      const from = performance.now();
      await unpack(page, 0);
      alone.push(performance.now() - from);
    }
  })().finally(() => {
    isDone = true;
    for (const { stop } of unpackers) stop();
  });
  const [pictures] = await Promise.all([
    film(bench, { passes: [pass], enough: (drawn) => isDone && drawn > 2 }),
    unpacking,
  ]);
  const bytes = packed.reduce((sum, page) => sum + page.bytes.byteLength, 0) / packed.length;
  return {
    ms: spreadOf(together),
    also: {
      'KB in a packed page': bytes / 1000,
      'ms for one page alone, there and back': spreadOf(alone).middle,
      'ms between two pictures at most, while pages were unpacked': smoothnessOf(pictures, bench.rhythm)
        .interval.most,
    },
  };
};

/** Holds the heights that this browser gets against what they have to be. A quick answer that is wrong says nothing. */
async function compare(unpacked: readonly UnpackedGround[]): Promise<void> {
  const found = await Promise.all(unpacked.map(({ heights }) => hashOf(new Uint8Array(heights.buffer))));
  if (found.every((hash, at) => hash === HEIGHTS[at])) return;
  throw new Error(
    `This browser unpacks a page of ground into other heights than it holds: ${found.join(', ')}. So no number is given.`,
  );
}

interface Unpacker {
  /** Hands a page over, and waits for the ground in it. */
  unpack(page: PackedPage): Promise<UnpackedGround>;
  stop(): void;
}

function startUnpacker(): Unpacker {
  const worker = new GroundUnpacker();
  const waiting = new Map<number, PromiseWithResolvers<UnpackedGround>>();
  let count = 0;
  worker.addEventListener('message', ({ data }: MessageEvent<HandedBack>) => {
    const one = waiting.get(data.at);
    waiting.delete(data.at);
    if ('failed' in data) one?.reject(new Error(data.failed));
    else one?.resolve(data.ground);
  });
  worker.addEventListener('error', ({ message }) => {
    for (const one of waiting.values()) one.reject(new Error(`A worker that unpacks broke: ${message}`));
  });
  return {
    unpack({ name, bytes }) {
      const one = Promise.withResolvers<UnpackedGround>();
      count += 1;
      waiting.set(count, one);
      const handed: Handed = { at: count, name, bytes };
      worker.postMessage(handed, [bytes]);
      return one.promise;
    },
    stop: () => worker.terminate(),
  };
}
