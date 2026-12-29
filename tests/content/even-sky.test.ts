import { describe, expect, test } from 'vitest';
import { addSpan, type ExactDate, type Span, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import { periodAt } from '../../contract/turns.ts';
import type { View } from '../../contract/view.ts';
import { zoomTo } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { runTo } from '../../engine/brain/time.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { blockOf, knownIn, made } from '../brain/known.ts';
import { chances, WINDOW } from '../brain/views.ts';
import { thingIn } from '../oracles/ground.ts';
import { joinOf } from '../oracles/pin.ts';
import { cosmos, inCosmos } from './sky.ts';

/*
 * How bright the stars are behind a globe of our own block while its days go by. At rest they come out behind its night
 * side, as they do for an eye that has got used to the dark. No eye does that in a few seconds (D-0246).
 */

const { fromSeconds, bySeconds } = limits.fastTime.evenSky;
const { endsInSeconds } = limits.pictures.changeOfPace;
const { release } = cosmos;
const known = knownIn(blockOf({ ...cosmos, materials: [] }));

const skyIn = (view: View) => planOf(known, view, WINDOW).exposure;

/** How many times one light is as bright as another, whichever of them is the brighter. */
const apart = (one: number, other: number) => Math.max(one / other, other / one);

/** So many parts of a span. */
const partOf = (span: Span, share: number) => spanOf(BigInt(Math.round(Number(toNanoseconds(span)) * share)));

/** How long a body takes to turn once. */
function turnOf(name: string, date: ExactDate): Span {
  const { turn } = thingIn(cosmos, inCosmos(name)).frame;
  if (!turn) throw new Error(`${name} does not turn.`);
  return periodAt(turn, date);
}

/**
 * Views from over any place on a globe, on dates of the last years. Each is at most half as wide as that at which the
 * globe comes in front.
 */
function viewsOf(name: string, seed: bigint): readonly View[] {
  const { between } = chances(seed);
  return Array.from({ length: 4 }, () => {
    const date = addSpan(release.present, { days: -Math.floor(between(3, 4000)), nanoseconds: 0 });
    const ground = [between(-180, 180), between(-70, 70)] as const;
    const view = {
      ...release.firstView,
      chosen: inCosmos(name),
      date,
      angles: { ...release.firstView.angles, ground },
    };
    return { ...view, width: joinOf(cosmos, view) * between(0.07, 0.5) };
  });
}

describe.for([
  ['earth', 246n],
  ['mars', 247n],
  ['saturn', 249n],
] as const)('the sky behind the globe of %s', { timeout: 60_000 }, ([name, seed]) => {
  const views = viewsOf(name, seed);

  /** The same view on so many dates of one turn, evenly spread. */
  const overTurn = (view: View, count = 12) => {
    const turn = turnOf(name, view.date);
    return Array.from({ length: count }, (_, at) => ({
      ...view,
      date: addSpan(view.date, partOf(turn, at / count)),
    }));
  };

  test('is as bright at every hour while its days go by in seconds, and as in the mean over a day at rest', () => {
    let most = 1;
    for (const view of views) {
      const dates = overTurn(view);
      const atRest = dates.map((view) => skyIn({ ...view, pace: STILL }));
      const mean = atRest.reduce((sum, one) => sum + 1 / one, 0) / atRest.length;
      most = Math.max(most, Math.max(...atRest) / Math.min(...atRest));
      for (const seconds of [bySeconds, 0.1]) {
        const pace = partOf(turnOf(name, view.date), 1 / seconds);
        const skies = dates.map((view) => skyIn({ ...view, pace }));
        const words = `${JSON.stringify(view)}, a day in ${seconds} s`;
        expect(Math.max(...skies) / Math.min(...skies), words).toBeLessThan(1.05);
        for (const sky of skies) expect(apart(1 / sky, mean), words).toBeLessThan(1.15);
      }
    }
    // Without this the stars would flare up behind each night.
    expect(most).toBeGreaterThan(1.5);
  });

  test('is that of the hour while a day takes a minute or more', () => {
    for (const view of views) {
      const pace = partOf(turnOf(name, view.date), 1 / (1.01 * fromSeconds));
      for (const at of overTurn(view, 5)) {
        expect(skyIn({ ...at, pace }) / skyIn({ ...at, pace: STILL })).toBeCloseTo(1, 9);
      }
    }
  });

  test('never jumps, not as time speeds up nor as the globe comes in front', () => {
    const steps = 60;
    for (const view of views) {
      const turn = turnOf(name, view.date);
      const paces = Array.from({ length: steps + 1 }, (_, at) => {
        const seconds = 2 * fromSeconds * (bySeconds / 2 / (2 * fromSeconds)) ** (at / steps);
        return { ...view, pace: partOf(turn, 1 / seconds) };
      });
      const widest = 1.5 * joinOf(cosmos, view);
      const { ground: _, ...angles } = view.angles;
      const widths: View[] = [{ ...view, angles, pace: partOf(turn, 1 / 12), width: widest }];
      for (let at = 1; at <= steps; at += 1) {
        // A zoom hands the side over from the stars to the ground.
        widths.push(zoomTo(known, widths.at(-1) as View, widest * 0.1 ** (at / steps)) as View);
      }
      for (const row of [paces, widths]) {
        const skies = row.map(skyIn);
        for (const [at, sky] of skies.slice(1).entries()) {
          expect(apart(sky, skies[at] as number), JSON.stringify(row[at + 1])).toBeLessThan(1.1);
        }
      }
    }
  });

  test('goes over to that of the last hour as time slows down into the present', () => {
    const pictures = 60;
    for (const { date: _, ...view } of views) {
      const pace = partOf(turnOf(name, release.present), 1 / 12);
      const date = addSpan(release.present, partOf(pace, -1.5 * endsInSeconds));
      const start = { ...view, date, pace };
      const run = { from: date, aSecond: pictures };
      let before = skyIn(start);
      for (let at = 1; at <= 4 * endsInSeconds * pictures; at += 1) {
        const sky = skyIn(made(runTo(known, start, { ...run, pictures: at })).view);
        expect(apart(sky, before), JSON.stringify([start, at])).toBeLessThan(1.05);
        before = sky;
      }
      expect(before / skyIn({ ...view, date: release.present, pace: STILL })).toBeCloseTo(1, 9);
    }
  });
});
