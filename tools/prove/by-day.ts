import type { Id } from '../../contract/names.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import { addSpan, SECONDS_A_DAY, spanOf } from '../../contract/time/dates.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { OpenRelease } from './release.ts';

/** A place on the ground of a body, on a day. */
export interface Place {
  readonly on: Id;
  /** Its longitude and its latitude, in degrees. */
  readonly at: readonly [longitude: number, latitude: number];
  /** In the words of the calendar, such as `2026-06-21`, or `-20000-06-21` for one before the year 0. */
  readonly day: string;
}

export interface SeenByDay {
  /** It shows the whole body, with the place in the middle. */
  readonly view: View;
  /** How high its sun stands there, in degrees. Left out where no light falls on the body. */
  readonly high?: number;
}

/** So high the sun shows a ground best: it lights the slopes, and they still throw shadows. */
const BEST = 40;
/** So many times of the day are tried. */
const TIMES = 48;
/** A picture of a whole body is so many of its radii wide. */
const WHOLE = 5;
const SMALL: Window = { across: 64, down: 64, quality: { across: 64, down: 64, pictures: 60 }, beat: 0 };

/** A view of a place at the time of its day at which the sun shows it best. */
export async function byDay({ known, bring, planned }: OpenRelease, place: Place): Promise<SeenByDay> {
  const { on, at, day } = place;
  await bring(on);
  const { firstView, calendar } = known.release;
  const dates = calendarOf(calendar);
  const asked = dates.value?.read(day);
  if (!asked?.value) throw new Error(dates.fault ?? asked?.fault);
  const phases = known.outside(on)?.body?.phases;
  if (!phases) throw new Error(`This world has no body "${on}".`);
  const { kept: _, away: __, picked: ___, ...still } = firstView;
  const view: View = {
    ...still,
    chosen: on,
    pin: { follows: 'body' },
    angles: { ...firstView.angles, ground: at },
    width: WHOLE * (phases.at(-1)?.radius ?? 0),
    date: asked.value.from,
  };
  let best: SeenByDay = { view };
  for (let time = 0; time < TIMES; time += 1) {
    const seconds = (time * SECONDS_A_DAY) / TIMES;
    const then = { ...view, date: addSpan(view.date, spanOf(BigInt(seconds) * 1_000_000_000n)) };
    const high = heightOfSun(await planned(then, SMALL), on);
    if (high === undefined) continue;
    if (Math.abs(high - BEST) < Math.abs((best.high ?? Number.POSITIVE_INFINITY) - BEST)) {
      best = { view: then, high };
    }
  }
  return best;
}

/** How high the brightest lamp stands over the place in the middle of a picture, in degrees. */
function heightOfSun({ things, globes, lamps }: Plan, on: Id): number | undefined {
  const [ball, lamp] = [
    globes.find(({ of }) => of === on) ?? things.find(({ thing }) => thing === on),
    lamps[0],
  ];
  if (!ball || !lamp) return undefined;
  // The place lies in the middle of the picture, so up is the way there from the middle of the body.
  const up = ball.at.map((far) => -far);
  const way = lamp.at.map((far, axis) => far - (ball.at[axis] ?? 0));
  const along = way.reduce((sum, far, axis) => sum + far * (up[axis] ?? 0), 0);
  return (Math.asin(along / (Math.hypot(...way) * Math.hypot(...up))) * 180) / Math.PI;
}
