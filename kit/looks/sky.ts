import { type ExactDate, NANOSECONDS_A_SECOND, SECONDS_A_DAY } from '../../contract/time/dates.ts';
import cloudsCode from './clouds.wgsl?raw';

/*
 * The map that the clouds of clear air come from: the weather of a real day on the six sides of a cube. It holds one
 * number a pixel, which says how much a cloud hides of what lies under it.
 */

/**
 * The file. The six sides lie in two rows of three, in the order in which a chip counts them: +x, -x, +y, -y, +z, -z. Each
 * smaller copy of them lies to the right of the first one, the one under the other, down to a single pixel a side.
 */
export const SKY = {
  address: new URL('./sky.webp', import.meta.url).href,
  /** How many pixels one side is across. */
  side: 1024,
  /** How many smaller copies there are. */
  copies: 10,
} as const;

/** What reads it. A shader that uses it needs the noise and the skins of looks as well. */
export const CLOUDS = { file: 'kit/looks/clouds.wgsl', code: cloudsCode };

/** What lies in the sky over a body at a date. `clouds.wgsl` says the same to the chip. */
export interface Sky {
  /** Of two weathers, how far each is turned eastward. One that is less than 0 lies the other way up as well. */
  readonly turned: readonly [number, number];
  /** How many days ago each was as it is on the map. */
  readonly days: readonly [number, number];
  /** How much of each is there, from 0 to 1. */
  readonly strength: readonly [number, number];
  /** How much of the sky shows the mean of very many weathers, and none of its own. */
  readonly mean: number;
}

/** From one weather to the next so many days go by. */
const APART = 3;
/** One weather after another is turned by this share of a circle. So none lies again where another one lay. */
const NEXT = (Math.sqrt(5) - 1) / 2;
/** So many weathers a second can be told apart, and at so many nothing is seen any more but their mean. */
const [SEEN, BLURRED] = [2, 3] as const;

/**
 * The sky at a date, while so many seconds of the block pass in a second of watching. It follows from these alone, so a
 * date has the same sky at every visit.
 */
export function skyAt({ day, nanoseconds }: ExactDate, pace: number): Sky {
  const at = (day + nanoseconds / NANOSECONDS_A_SECOND / SECONDS_A_DAY) / APART;
  const first = Math.floor(at);
  const gone = at - first;
  const comes = softly((gone - 0.2) / 0.6);
  const turnOf = (which: number) => {
    const share = (((which * NEXT) % 1) + 1) % 1;
    // The first two of every four stand as they do on the map, and the next two the other way up.
    return (which & 2 ? -1 : 1) * 2 * Math.PI * (share || 1);
  };
  return {
    turned: [turnOf(first), turnOf(first + 1)],
    days: [gone * APART, (gone - 1) * APART],
    strength: [1 - comes, comes],
    mean: softly((Math.abs(pace) / SECONDS_A_DAY / APART - SEEN) / (BLURRED - SEEN)),
  };
}

/** From 0 to 1, slow at both ends. */
function softly(share: number): number {
  const held = Math.min(1, Math.max(0, share));
  return held * held * (3 - 2 * held);
}
