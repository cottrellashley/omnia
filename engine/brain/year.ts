import { SEASON } from '../../contract/ground-by-date.ts';
import type { Id } from '../../contract/names.ts';
import type { YearSeen } from '../plan/plan.ts';
import { lightIn } from './light.ts';
import type { Here } from './round.ts';
import { type Season, seasonOver } from './season.ts';
import type { Stand } from './stand.ts';
import { into } from './vectors.ts';

/*
 * What the year does to whatever grows on a ground.
 *
 * It follows from one thing alone: how much light a day gives there. That is more the higher the lamp climbs and the longer
 * it stands over the ground, so it follows from the latitude and from how far the body leans. Ground and air take a while to
 * get warm and cold, and so all that grows is a twelfth of a round behind the light.
 *
 * Leaves come out once a day gives enough light, and fall once it gives too little. A place whose poorest days still give
 * enough keeps its leaves. So the further from the equator a place lies, the later its trees are green and the sooner they
 * are bare, and in a warm land they never are. No place has a calendar of its own.
 */

/**
 * The light of a day at which each of these begins and ends, beside that of a day on the equator with the lamp right over
 * it. For a town as far from the equator as New York, leaves come out from the middle of April to the middle of May, turn from the
 * middle of October on, and fall in November.
 */
const COME_OUT = [0.7, 0.9] as const;
const GROW_UP = [0.92, 1.08] as const;
const TURN = [0.8, 0.66] as const;
const FALL = [0.68, 0.5] as const;
const WITHER = [0.95, 0.5] as const;
/** By how much the best day of a year has to beat the poorest one, for anything to follow the year. */
const HAS_SEASONS = [0.1, 0.3] as const;
/** So much more light than on the poorest day, or so much less than on the best one, and what was before is over. */
const SOON = 0.06;

const LAGS = 2 * Math.PI * SEASON.leaves;

/** What everything that follows a year goes by, at one place: the sine of its latitude, and the season of its body. */
export interface YearHere {
  readonly north: number;
  readonly season: Pick<Season, 'season' | 'evened'>;
}

/** Says of a body what time of its year it is on its ground in the middle of the picture. Without a lamp nothing is said. */
export function yearsIn(here: readonly Here[], stand: Stand): (of: Id) => YearHere | undefined {
  const things = new Map(here.map((one) => [one.outside.id, one]));
  const { lamps } = lightIn(here, stand.width, () => false);
  return (of) => {
    const body = things.get(of);
    if (!body || lamps.length === 0) return undefined;
    const pole = into(stand.eye, body.fixed.axes[2]);
    const [x, y, z] = body.at;
    // The middle of the picture lies on the ground, so the way out of it there is the one from the middle of the body.
    const out = [-x, -y, -z] as const;
    const far = Math.hypot(...out);
    if (far === 0) return undefined;
    const north = (out[0] * pole[0] + out[1] * pole[1] + out[2] * pole[2]) / far;
    return { north, season: seasonOver(body, lamps, things, stand) };
  };
}

/** What the year does at such a place to all that grows there. */
export function yearAt(north: number, { season: [now, before], evened }: YearHere['season']): YearSeen {
  const [cos, sin] = [Math.cos(LAGS), Math.sin(LAGS)];
  const light = lightOfDay(north, now * cos + before * sin);
  /** Whether the days were growing longer. */
  const wasRising = (now * sin - before * cos) * north > 0;
  const leans = Math.hypot(now, before);
  const [least, most] = [-leans, leans].map((lamp) => lightOfDay(Math.abs(north), lamp)) as [number, number];
  const hasSeasons = between(HAS_SEASONS, most - least);
  /** How many of its leaves a tree has lost by the poorest day. */
  const loses = hasSeasons * between(FALL, least);
  const isNew = between([least, least + SOON], light);
  /** By the best day every leaf is grown up, and none has turned. */
  const isBest = between([most - SOON, most], light);
  /** How many leaves a tree has once its days have grown to so much light. */
  const inSpring = (light: number) => 1 - loses * (1 - between(COME_OUT, light));
  const year = wasRising
    ? {
        leaves: inSpring(light),
        turned: loses * (1 - isNew),
        young: loses * isNew * (1 - between(GROW_UP, light)) * (1 - isBest),
      }
    : {
        // Where even the best day is a poor one, a tree has never had them all.
        leaves: Math.min(inSpring(most), 1 - hasSeasons * between(FALL, light)),
        turned: loses * between(TURN, light) * (1 - isBest),
        young: 0,
      };
  // Where the years go by too fast to be followed, a tree stands as it does at its best, and grass as it is in the mean.
  const mean = between(WITHER, (least + most) / 2);
  return {
    leaves: year.leaves + (1 - year.leaves) * evened,
    turned: year.turned * (1 - evened),
    young: year.young * (1 - evened),
    withered: hasSeasons * (between(WITHER, light) * (1 - evened) + mean * evened),
  };
}

/**
 * How much light one turn of a body gives to a place on it, by the sines of its latitude and of how high the lamp stands over
 * the equator. On the equator, with the lamp right over that, it is 1.
 */
export function lightOfDay(north: number, lamp: number): number {
  const [level, across] = [Math.sqrt(1 - north * north), Math.sqrt(1 - lamp * lamp)];
  /** From noon to dusk, as an angle: half a turn where the lamp never sets, and 0 where it never rises. */
  const dusk = Math.acos(Math.min(1, Math.max(-1, -(north * lamp) / Math.max(level * across, 1e-9))));
  return dusk * north * lamp + level * across * Math.sin(dusk);
}

/** How far something has come from the first of two numbers to the second, from 0 up to 1, without a jerk at either. */
function between([from, to]: readonly [number, number], at: number): number {
  const share = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return share * share * (3 - 2 * share);
}
