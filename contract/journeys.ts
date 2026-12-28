import { andThen, inside, list, name, number, oneOf, optional, type Reader, record, say } from './reading.ts';
import { type Terms, viewInRecipe } from './release.ts';
import {
  addSpan,
  compareSpans,
  type ExactDate,
  type Span,
  spanBetween,
  spanOf,
  toNanoseconds,
} from './time/dates.ts';
import { type Pace, STILL } from './time/pace.ts';
import type { View } from './view.ts';

/**
 * A path of stops. The rig plays one to measure, a story is told along one, and the engine loads ahead along it. What it
 * shows follows from a clock that is given from outside. Decision note D-0050 says what it shows between two stops.
 */
export interface Journey {
  readonly name: string;
  readonly stops: readonly Stop[];
}

export interface Stop {
  /** What is seen at the stop. Only the last one gives a pace, at which the date goes on once the journey is over. */
  readonly view: View;
  /** How many seconds of watching the way here takes from the stop before. The first stop has no way here, and 0. */
  readonly leg: number;
  /** Whether the way here runs at one speed, or sets off and arrives gently. */
  readonly ease: 'steady' | 'gentle';
}

export function journey(terms: Terms): Reader<Journey> {
  const stop = record<Stop>({
    view: viewInRecipe(terms),
    leg: optional(
      number('a number of seconds, 0 or more', (seconds) => seconds >= 0),
      0,
    ),
    ease: optional(oneOf('steady', 'gentle'), 'gentle'),
  });
  return record<Journey>({
    name: { field: 'journey', reader: name },
    stops: andThen(list(stop, 2), (stops, given) => {
      for (const [at, { view }] of stops.slice(0, -1).entries()) {
        if (compareSpans(view.pace, STILL) === 0) continue;
        say(
          inside(given, at, 'view', 'pace'),
          'The way to the next stop sets the pace, so this counts for nothing. Leave "pace" out. To let time run at a stop, give another stop with the same view and a later date.',
        );
      }
      const wrong = stops.findIndex(({ leg }, at) => leg > 0 !== at > 0);
      if (wrong < 0) return stops;
      return wrong === 0
        ? say(
            inside(given, 0, 'leg'),
            'A journey starts at its first stop, so no way leads there. Leave "leg" out.',
          )
        : say(
            inside(given, wrong, 'leg'),
            'Say how long the way to this stop takes: give a "leg" in seconds.',
          );
    }),
  });
}

/** How far a journey has come: the leg that it is on, and what follows from the clock alone. */
export interface Progress {
  /** The stop that the leg comes from, and the one that it leads to. Before the start and after the end they are the same. */
  readonly from: View;
  readonly to: View;
  /** How much of the leg is done, from 0 to 1, as its ease has it. All that changes on a leg goes by this share. */
  readonly share: number;
  readonly width: number;
  readonly date: ExactDate;
  readonly pace: Pace;
}

/** How far a journey has come after so many seconds of watching. */
export function progressAt({ stops }: Journey, seconds: number): Progress {
  const [first, last] = [stops[0], stops.at(-1)];
  if (!first || !last) throw new RangeError('A journey without a stop leads nowhere.');
  if (seconds < 0) return standing(first.view, STILL);
  let [from, left] = [first.view, seconds];
  for (const { view: to, leg, ease } of stops.slice(1)) {
    if (left < leg) {
      const gone = left / leg;
      const isSteady = ease === 'steady';
      const share = isSteady ? gone : gone * gone * (3 - 2 * gone);
      const way = spanBetween(from.date, to.date);
      return {
        from,
        to,
        share,
        // Equal shares of the way are equal numbers of doublings.
        width: from.width * (to.width / from.width) ** share,
        date: addSpan(from.date, partOf(way, share)),
        pace: partOf(way, (isSteady ? 1 : 6 * gone * (1 - gone)) / leg),
      };
    }
    left -= leg;
    from = to;
  }
  return standing(last.view, last.view.pace);
}

function standing(view: View, pace: Pace): Progress {
  return { from: view, to: view, share: 1, width: view.width, date: view.date, pace };
}

/** So much of a span. The share is taken as a whole number of small parts, so that the sum is exact. */
function partOf(span: Span, share: number): Span {
  const parts = 2 ** 52;
  return spanOf(toNanoseconds(span) * BigInt(Math.round(share * parts)), BigInt(parts));
}
