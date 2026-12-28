import { lampAt } from '../draw/daylight.ts';
import { type Eye, type Lamp, type Late, TILTED } from '../draw/eye.ts';
import { between, type Place } from '../draw/places.ts';
import { levelAt } from '../draw/strokes.ts';
import { on, type Track, widthOn } from '../tracks.ts';
import { CHURCH } from './church.ts';
import { HALL } from './hall.ts';
import { inTown } from './lots.ts';

/** What the film of the town shows, one part after another, and the second at which each ends. */
export const PARTS = [
  { shows: 'from 2 km to 172 m', until: 13 },
  { shows: 'six hundred years', until: 36 },
  { shows: 'a day and a night', until: 48 },
  { shows: 'from 200 m to 60 m, by the bridge and the market', until: 61 },
  { shows: 'a wall opens onto its stone', until: 76 },
] as const;

const TOWN = inTown(8, 52);
const QUAY = inTown(7, 10);
const SQUARE = inTown(16, 78);
/** The place on the tower where the wall opens. */
const WALL: Place = (() => {
  const [x, y, z] = inTown(2 + CHURCH.opens[0], 98 + 0.8);
  return [x, y, z + CHURCH.opens[1]];
})();

/** The places on the way, one after another. */
const PLACES = [TOWN, QUAY, SQUARE, WALL, TOWN];

const WIDTH: Track = [
  [0, 2000],
  [2, 2000],
  [13, 172],
  [36, 172],
  [40, 200],
  [48, 200],
  [53.5, 60],
  [60, 56],
  [66, 8.5],
  [70.5, 8.5],
  [76, 200],
];
/** Where the eye rests, by the number of the place, or how far it has gone from one place to the next. */
const AT: Track = [
  [0, 0],
  [48, 0],
  [53.2, 1],
  [55, 1],
  [60.5, 2],
  [65, 3],
  [70.5, 3],
  [76, 4],
];
/** The years run from a hamlet to a town. They slow down round the birth of the hall, and again round its end. */
const YEAR: Track = [
  [0, 1770],
  [13.4, 1770],
  [15.6, 1205],
  [16.6, 1205],
  [24, HALL.life[0] - 3],
  [26.6, HALL.life[0] + 4],
  [32, HALL.life[1] - 4],
  [34, HALL.life[1] + 5],
  [36, HALL.life[1] + 14],
];
const HOUR: Track = [
  [0, 16.6],
  [36.5, 16.6],
  [41.5, 20.1],
  [43.5, 21.8],
  [45.5, 26.5],
  [48, 33.4],
  [55, 38.6],
  [76, 40.6],
];
const OPENED: Track = [
  [64.6, 0],
  [69.2, 5.4],
  [70.5, 5.4],
  [73.5, 0],
];

/** For one second the tiles of this level and of finer ones do not come, while the eye goes on. */
const WITHHELD = { from: 6.2, until: 7.2, level: 1 } as const;
/** A stroke whose tile has just come takes this long to grow, in seconds. */
const GROWS = 0.45;
/** One round of the beat, in seconds. */
const BEAT = 12;

/** What the film of the town shows at some seconds. It follows from the seconds alone. */
export function townAt(seconds: number): Eye {
  const width = widthOn(WIDTH, seconds);
  const place = on(AT, seconds);
  const leg = Math.min(PLACES.length - 2, Math.floor(place));
  const middle = between(PLACES[leg] as Place, PLACES[leg + 1] as Place, place - leg);
  const date = on(YEAR, seconds);
  const pace = Math.abs(on(YEAR, seconds + 0.05) - on(YEAR, seconds - 0.05)) / 0.1;
  const late = lateAt(seconds);
  return {
    ...{ ...TILTED, middle, width, date },
    beat: (seconds / BEAT) % 1,
    lamp: averaged(lampAt(on(HOUR, seconds)), pace),
    // A house takes about a year to build, and never less than a third of a second to be seen.
    birth: Math.max(1.4, 0.36 * pace),
    opened: on(OPENED, seconds),
    ...(late && { late }),
    reach: width * 1.2 + 300,
    heights: [-3, Math.min(130, 30 + width * 0.05)],
  };
}

/** While years race by, no single hour can be shown. The light then comes from the whole sky, and throws no shadow. */
function averaged(lamp: Lamp, pace: number): Lamp {
  const racing = Math.max(0, Math.min(1, (pace - 6) / 20));
  const quiet = racing * racing * (3 - 2 * racing);
  return { ...lamp, sharp: lamp.sharp * (1 - quiet) };
}

/** The tiles that are late at some seconds, if any are. */
function lateAt(seconds: number): Late | undefined {
  const { from, until, level } = WITHHELD;
  if (seconds < from || seconds > until + GROWS) return undefined;
  const came = Math.max(0, Math.min(1, (seconds - until) / GROWS));
  return { from: level, held: levelAt(widthOn(WIDTH, from)), came };
}
