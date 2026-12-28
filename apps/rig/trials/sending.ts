import limits from '../../../limits/limits.json' with { type: 'json' };
import { amount } from '../bench.ts';
import { film } from '../film.ts';
import { type Drawn, smoothnessOf } from '../pictures.ts';
import { buildWall, TILE_BYTES } from '../shapes/tiles.ts';
import { spreadOf } from '../spread.ts';
import type { Trial } from './trial.ts';

const MEBIBYTE = 2 ** 20;
const SENDING = 'sending tiles';
/** More than this for each picture is not tried, in MiB. */
const MOST = 16;

/** What it costs the thread of the engine to send tiles. Then more and more for each picture, until pictures are late. */
export const sending: Trial = async (bench) => {
  const { chip, format, rhythm } = bench;
  const wall = await buildWall(chip, format);
  const { sentMiB } = limits.trials.sending;
  const sent = async (mebibytes: number, pictures: number, send = wall.send) => {
    return film(bench, {
      passes: [wall.pass],
      warm: amount(bench, 10, 1),
      enough: (drawn) => drawn >= pictures,
      before: (_, doing) => doing(SENDING, () => send((mebibytes * MEBIBYTE) / TILE_BYTES)),
    });
  };
  const costOf = (pictures: readonly Drawn[]) => spreadOf(pictures.map(({ doings }) => doings[SENDING] ?? 0));
  const ms = costOf(await sent(sentMiB, amount(bench, 300, 3)));
  const byBrowser = costOf(await sent(sentMiB, amount(bench, 100, 3), wall.sendByBrowser));
  let most = 0;
  for (let each = sentMiB; each <= amount(bench, MOST, sentMiB); each *= 2) {
    const { interval } = smoothnessOf(await sent(each, amount(bench, 45, 3)), rhythm);
    // One picture in twenty may be late for a reason of its own.
    if (interval.p95 > 1.5 * rhythm.refresh * rhythm.every) break;
    most = each;
  }
  return {
    ms,
    also: {
      'ms with the call that the browser has for it, for 95%': byBrowser.p95,
      [`MiB for each picture before pictures were late, up to ${MOST}`]: most,
    },
  };
};
