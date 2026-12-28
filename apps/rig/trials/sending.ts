import limits from '../../../limits/limits.json' with { type: 'json' };
import { amount, type Bench } from '../bench.ts';
import { film } from '../film.ts';
import { smoothnessOf } from '../pictures.ts';
import { buildWall, TILE_BYTES, type Wall } from '../shapes/tiles.ts';
import { spreadOf } from '../spread.ts';
import type { Trial } from './trial.ts';

const MEBIBYTE = 2 ** 20;
const SENDING = 'sending tiles';
/** More than this for each picture is not tried, in MiB. */
const MOST = 16;

/** What it costs the thread of the engine to send tiles. Then more and more for each picture, until pictures are late. */
export const sending: Trial = async (bench) => {
  const wall = await buildWall(bench.chip, bench.format);
  const { rhythm } = bench;
  const { sentMiB } = limits.trials.sending;
  const sent = await send(bench, wall, sentMiB, amount(bench, 300, 3));
  let most = 0;
  for (let each = sentMiB; each <= amount(bench, MOST, sentMiB); each *= 2) {
    const { interval } = smoothnessOf(await send(bench, wall, each, amount(bench, 45, 3)), rhythm);
    // One picture in twenty may be late for a reason of its own.
    if (interval.p95 > 1.5 * rhythm.refresh * rhythm.every) break;
    most = each;
  }
  return {
    ms: spreadOf(sent.map(({ doings }) => doings[SENDING] ?? 0)),
    also: { [`MiB for each picture before pictures were late, up to ${MOST}`]: most },
  };
};

function send(bench: Bench, { pass, send }: Wall, mebibytes: number, pictures: number) {
  const tiles = (mebibytes * MEBIBYTE) / TILE_BYTES;
  return film(bench, {
    passes: [pass],
    warm: amount(bench, 10, 1),
    enough: (drawn) => drawn >= pictures,
    before: (_, doing) => doing(SENDING, () => send(tiles)),
  });
}
