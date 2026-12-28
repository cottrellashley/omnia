import { lengthInWords } from '../../contract/checked.ts';
import { hasGround, isStable, largestGround } from '../../contract/fit/ground.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Release } from '../../contract/release.ts';
import { addSpan, compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { instantsBetween } from '../../engine/brain/instants.ts';
import { choose, zoomTo } from '../../engine/brain/moves.ts';
import { GROUND_JOIN } from '../../engine/brain/widths.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Compared } from './page/page.ts';
import { withoutStars } from './places.ts';
import type { OpenRelease } from './release.ts';
import type { Screen } from './screen.ts';
import { dateSteps, lateSteps, type Step, sidesAt, WINDOW, zoomSteps } from './steps.ts';

/*
 * The crossings from the mark of a body to its whole globe. Each is proved in four ways: as a film of the zoom, by its
 * two sides at one view, with its tiles arriving late, and at every tick at which the date changes what is drawn.
 */

/** What one of the proofs has found. */
export interface Proved {
  readonly what: string;
  /** The steps that were drawn, and what came out of each. */
  readonly steps: readonly { readonly step: Step; readonly compared: Compared }[];
}

const WITHIN = limits.pictures.light.withinPercent;

/** The steps of a proof that do not keep to a pass mark, and what is wrong with each. */
export function faultsOf({ steps }: Proved): { readonly step: Step; readonly said: string }[] {
  return steps.flatMap(({ step, compared: { jump, light } }) => {
    const [x, y] = jump.at;
    const off = 100 * Math.max(0, ...light.map(([one, other]) => apart(one, other)));
    const faults: string[] = [];
    if (jump.pixels > step.mayJump) {
      const where = `${x} pixels from the left and ${y} from the top`;
      faults.push(
        `Something jumps by ${jump.pixels.toFixed(2)} pixel, ${where}. The most is ${step.mayJump}.`,
      );
    }
    if (off > WITHIN)
      faults.push(`The light of a ball changes by ${off.toFixed(1)}%. The most is ${WITHIN}%.`);
    return faults.map((said) => ({ step, said: `${step.where}: ${said}` }));
  });
}

/** Two amounts of light as a share of the larger. What is as dark as the last step of a screen counts as dark. */
function apart(one: number, other: number): number {
  return Math.abs(one - other) / Math.max(one, other, DARK);
}
const DARK = 0.002;

/** Every body with a ground, from the top of the tree down. */
export async function* bodiesIn({ known, inside }: OpenRelease): AsyncGenerator<Outside> {
  const first = known.thing(known.release.firstView.chosen);
  const top = typeof first === 'object' ? first.way.slice(0, 1) : [];
  for (const queue: Outside[] = [...top]; queue.length > 0; ) {
    const outside = queue.shift() as Outside;
    if (hasGround(outside.body?.phases)) yield outside;
    if (outside.inside === undefined) continue;
    queue.push(...(await inside(outside.inside)).map((child) => child.outside));
  }
}

/** So many of the radii of a body the view is wide: before its mark opens, and once its tiles have taken over. */
const [FROM, TO] = [2 * 720, GROUND_JOIN / 8 / 1.5] as const;

/** The three widths at which the dates are proved: the crossing has just begun, is half way, and is nearly over. */
const WIDTHS = [GROUND_JOIN / 1.1, GROUND_JOIN / 2.8, GROUND_JOIN / 7] as const;

export async function* provedCrossings(
  release: OpenRelease,
  screen: Screen,
  body: Outside,
  inWords: (date: ExactDate) => string,
): AsyncGenerator<Proved> {
  const { known } = release;
  const radius = largestGround(body.body?.phases ?? []);
  const dates = datesWithGround(body, known.release);
  const view = await viewOf(release, body, dates.shown, FROM * radius);
  const drawn = async (
    what: string,
    steps: AsyncIterable<Step> | Iterable<Step | undefined>,
    isLit = true,
  ) => {
    const all: { step: Step; compared: Compared }[] = [];
    for await (const step of steps) {
      if (!step) continue;
      const near = { ...step, before: withoutStars(step.before), after: withoutStars(step.after) };
      const compared = await screen.compare(near);
      all.push({ step: near, compared: isLit ? compared : { ...compared, light: [] } });
    }
    return { what, steps: all };
  };
  // What comes too near to the eye goes clear on the way in, and its light goes with it. So here the light counts for nothing.
  yield await drawn('The zoom in', zoomSteps(release, view, TO * radius), false);
  const views = WIDTHS.map((radii) => zoomTo(known, view, radii * radius) as View);
  const plans = [];
  for (const each of views) plans.push([each, await release.planned(each, WINDOW)] as const);
  const [first] = plans;
  yield await drawn('Both sides where the crossing begins', first ? [sidesAt(first[1], first[0])] : []);
  yield await drawn(
    'Its tiles late',
    plans.flatMap(([each, plan]) => [...lateSteps(known, plan, each)]),
  );
  const instants = [dates.from, ...instantsBetween(known, body.id, dates.from, dates.to), dates.to].filter(
    (date, at, all) => at === 0 || compareDates(all[at - 1] as ExactDate, date) < 0,
  );
  for (const each of views) {
    const wide = `Every change by the date, where the view is ${lengthInWords(each.width)} wide`;
    yield await drawn(wide, dateSteps(release, each, instants, inWords));
  }
}

/**
 * A view of a body from so far, with the date and the width set. It is chosen from as far off as the release goes, where
 * everything lies in one point. So nothing is left over in the picture of what was looked at before.
 */
async function viewOf(
  { known, bring, planned }: OpenRelease,
  { id }: Outside,
  date: ExactDate,
  width: number,
): Promise<View> {
  await bring(id);
  const { firstView, name, ruler } = known.release;
  const start: View = { ...firstView, release: name, date };
  await planned(start, WINDOW);
  const furthest = zoomTo(known, start, ruler.largest);
  if (furthest) await planned(furthest, WINDOW);
  const chosen = furthest && choose(known, furthest, id);
  const view = chosen && zoomTo(known, chosen, width);
  if (!view) throw new Error(`Nothing says where "${id}" lies.`);
  return view;
}

/** The stretch in which a body has a ground, and a date in it at which the zoom is filmed. */
function datesWithGround({ life, body }: Outside, { present, firstView }: Omit<Release, 'clocks'>) {
  const [phases, lives] = [body?.phases ?? [], body?.life ?? life];
  const from = phases.find(isStable)?.date?.date ?? lives.start.date;
  const to = lives.end ? addSpan(lives.end.date, { days: -1, nanoseconds: 0 }) : present;
  const isIn = compareDates(from, firstView.date) <= 0 && compareDates(firstView.date, to) <= 0;
  return { from, to, shown: isIn ? firstView.date : to };
}
