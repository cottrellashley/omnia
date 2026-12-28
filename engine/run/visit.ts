import type { Id } from '../../contract/names.ts';
import { faultsOnWay, openedIn } from '../../contract/opened.ts';
import type { Fault, Reading } from '../../contract/reading.ts';
import type { Release } from '../../contract/release.ts';
import { isByFlow, isStill } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Action } from '../act/actions.ts';
import type { Refused } from '../act/notices.ts';
import type { Asked, Size } from '../act/threads.ts';
import type { Run } from '../brain/clock.ts';
import { type Moved, type PlaceTakenUp, placeAfter } from '../brain/time.ts';
import type { PictureTime } from './loop.ts';
import type { Parts } from './parts.ts';

/** Where a visit stands between two pictures. It is a plain value, and the next follows from it and from what is asked. */
export interface Visit {
  /** There is none before the release is here, nor while the first thing to open waits for its pages. */
  readonly view?: View;
  /** The number of the last picture. */
  readonly picture: number;
  /** The picture at which a person last did something. */
  readonly touched: number;
  /** While time runs. */
  readonly run?: Run;
  /** A place that the pin took up as the date moved, until a page has said which plate carries it. */
  readonly place?: PlaceTakenUp;
  /**
   * What waits for a page that is not here yet. Once there is a view, that is one thing at most, to open or to choose, and
   * all else goes on meanwhile. Only while it is not known what the view is about do all of its moves wait, in their order.
   */
  readonly waits: readonly Asked[];
}

/** What came between two pictures. */
export interface Between extends PictureTime {
  readonly asked: readonly Asked[];
  readonly size: Size;
}

export interface Next {
  readonly visit: Visit;
  /** The numbers of the actions that were done, in their order. */
  readonly done: readonly number[];
  readonly refused: readonly Refused[];
  /** Whether another view or another date was opened at once. */
  readonly hasJumped: boolean;
}

/** What the next view follows from, beside what was asked. */
type Known = Pick<Parts, 'wayTo' | 'moves'> & { readonly release: Omit<Release, 'clocks'> };

const TOO_LATE = [
  {
    path: [],
    said: 'Something was done since the picture that this answers. Answer what is shown now.',
  },
];

/** Where a visit stands at its next picture: first all that was asked is done, and then time goes on. */
export function nextVisit(visit: Visit, between: Between, known: Known): Next {
  const { moves, release } = known;
  const picture = visit.picture + between.passed;
  const done: number[] = [];
  const refused: Refused[] = [];
  let { view, touched, run, place } = visit;
  let [waits, hasJumped]: [readonly Asked[], boolean] = [[], false];
  const line = [...visit.waits, ...between.asked];

  ridePlate();
  if (!view) {
    // Of all that was opened before anything is shown, the last that is ready counts.
    const ready = line.findLastIndex(({ action }) => 'open' in action && opened(action.open, known)?.value);
    for (const one of line.splice(0, Math.max(0, ready))) refuse(one, []);
  }
  for (const [at, one] of line.entries()) {
    const { action, number, answers } = one;
    if (answers !== undefined && answers < touched) {
      refuse(one, TOO_LATE);
      continue;
    }
    if (!view && !('open' in action)) [view, hasJumped] = [release.firstView, true];
    const reading = view ? after(view, action) : 'open' in action ? opened(action.open, known) : undefined;
    if (reading === undefined && (!view || !('open' in action || 'choose' in action))) {
      waits = [...waits, ...line.slice(at)];
      break;
    }
    if (reading?.faults) {
      refuse(one, reading.faults);
      continue;
    }
    if ('open' in action || 'choose' in action) {
      // Whoever asks for something else no longer waits for what was asked before.
      for (const other of waits) refuse(other, []);
      waits = reading ? [] : [one];
    }
    if (!reading) continue;
    if ('open' in action) place = undefined;
    view = reading.value;
    done.push(number);
    if (answers === undefined && number > 0) touched = picture;
    if ('open' in action || 'date' in action) hasJumped = true;
    // The run counts its pictures from here on.
    if ('open' in action || 'date' in action || 'pace' in action) run = undefined;
    // Which flow counts goes by what is chosen and by the width. So a run by the flow goes on from here by another one.
    else if (run && isByFlow(view.pace) && !('turn' in action))
      run = { ...run, from: view.date, pictures: 0 };
  }
  if (!view && waits.length === 0) [view, hasJumped] = [release.firstView, true];
  if (view) [view, run] = afterTime(view);
  // The page may have been here all along.
  ridePlate();
  return {
    visit: {
      ...(view && { view }),
      picture,
      touched,
      ...(run && { run }),
      ...(place && { place }),
      waits,
    },
    done,
    refused,
    hasJumped,
  };

  function refuse({ action, number }: Asked, why: readonly Fault[]): void {
    refused.push({ refused: action, number, why });
  }

  /** A page that has come since may say which plate carries the place that the pin took up. */
  function ridePlate(): void {
    const riding = view && place && moves.riding(view, place);
    if (riding) [view, place] = [riding, undefined];
  }

  /** A view after its date has moved. On the way its pin may have taken up a place. */
  function goneTo(before: View, next: Moved | undefined): View | undefined {
    if (next) place = placeAfter(place, before, next);
    return next?.view;
  }

  /** The view after an action, or what is wrong with that. Nothing, while a page that says so is not here yet. */
  function after(view: View, action: Action): Reading<View> | undefined {
    if ('open' in action) return opened(action.open, known);
    if ('choose' in action) return chosen(view, action.choose, known);
    if ('zoom' in action) return made(moves.zoomed(view, view.width * action.zoom));
    if ('turn' in action) return made(moves.turned(view, action.turn, between.size));
    if ('date' in action) return made(goneTo(view, moves.dated(view, action.date)));
    return made({ ...view, pace: action.pace });
  }

  /** The view once time has gone on. The picture in which it begins to run still shows the date that it runs from. */
  function afterTime(view: View): [View, Run | undefined] {
    if (isStill(view.pace)) return [view, undefined];
    const { aSecond, passed } = between;
    const now: Run =
      run?.aSecond === aSecond
        ? { ...run, pictures: run.pictures + passed }
        : { from: view.date, aSecond, pictures: run ? passed : 0 };
    const next = goneTo(view, moves.ran(view, now));
    // While no page says what the view is about, it waits at its date, and the pictures go on to count.
    if (!next) return [view, now];
    return isStill(next.pace) ? [next, undefined] : [next, now];
  }
}

/** A view as it opens in the release, or what is wrong with it. Nothing, while the way to its thing is not here yet. */
function opened(view: View, { release, wayTo }: Known): Reading<View> | undefined {
  const reading = openedIn(view, release);
  if (reading.faults) return reading;
  const way = wayTo(view.chosen);
  const wayToKept = view.kept ? wayTo(view.kept.thing) : [];
  if (!way || !wayToKept) return undefined;
  const faults = faultsOnWay(view, way, wayToKept);
  return faults.length > 0 ? { faults } : reading;
}

function chosen(view: View, id: Id, { wayTo, moves }: Known): Reading<View> | undefined {
  const way = wayTo(id);
  if (!way) return undefined;
  // What a click has kept was found in the release when it was kept.
  const { kept: _, ...bare } = view;
  const faults = faultsOnWay({ ...bare, chosen: id, pin: { follows: 'body' } }, way);
  return faults.length > 0 ? { faults } : made(moves.chosen(view, id));
}

/** What a move has made of a view, or nothing while it cannot be made yet. */
function made(view: View | undefined): Reading<View> | undefined {
  return view && { value: view };
}
