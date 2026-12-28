import { metres } from './places.ts';
import { andThen, name, oneOf, optional, type Reader, record, refuse, say, text, under } from './reading.ts';
import { type CalendarOfRelease, calendarOf } from './time/calendar.ts';
import type { Clock } from './time/clocks.ts';
import type { ExactDate } from './time/dates.ts';
import { type Dating, instant, lengthOfTime } from './time/life.ts';
import { paceOrFlow, STILL } from './time/pace.ts';
import { type View, viewIn } from './view.ts';

/** One edition of the block: what holds for the whole of it. */
export interface Release {
  readonly name: string;
  readonly calendar: CalendarOfRelease;
  /** The instant at which the root of its tree starts. No date of a view is earlier. */
  readonly start: ExactDate;
  /** The instant that it calls now. Nothing in it is later. */
  readonly present: ExactDate;
  readonly ruler: Ruler;
  /** The account of the past that a recipe belongs to where it names no other. */
  readonly account: string;
  /** The layers that no view shows unless it asks for them. Each name stands here once, whichever maps have it. */
  readonly layers: readonly string[];
  /** The finer clocks that its happenings carry. */
  readonly clocks: readonly Clock[];
  /** What a visitor sees before doing anything. */
  readonly firstView: View;
}

/** What the recipe of a release says. Its start, its layers and its clocks are written in other recipes. */
export type ReleaseInRecipe = Omit<Release, 'start' | 'layers' | 'clocks'>;

/** The two ends of the zoom, as widths in metres. */
export interface Ruler {
  readonly smallest: number;
  readonly largest: number;
}

/** What a release settles for every recipe in it. */
export interface Terms extends Dating {
  readonly release: string;
  readonly present: ExactDate;
  readonly account: string;
}

const calendar = record<CalendarOfRelease>({ name, dayZero: text });

/** Reads the terms out of the recipe of a release. They come first, because nothing else can be read without them. */
export const terms: Reader<Terms> = (given) => {
  const known = andThen(calendar, (named, given) => {
    const { value, fault } = calendarOf(named);
    return fault === undefined ? value : say(given, fault);
  })(under(given, 'calendar'));
  return {
    release: name(under(given, 'release')),
    calendar: known,
    present: instant({ calendar: known })(under(given, 'present')),
    account: name(under(given, 'account')),
  };
};

/** Reads the recipe of a release. */
export function release(terms: Terms): Reader<ReleaseInRecipe> {
  return record<ReleaseInRecipe>({
    name: { field: 'release', reader: name },
    calendar,
    present: instant(terms),
    ruler: andThen(record<Ruler>({ smallest: metres, largest: metres }), (ruler, given) => {
      if (ruler.smallest < ruler.largest) return ruler;
      return refuse(given, 'Give a "largest" that is more than the "smallest".');
    }),
    account: name,
    firstView: viewInRecipe(terms),
  });
}

/** Reads a view from a recipe. Where it leaves them out, the date is the present, and time stands still. */
export function viewInRecipe(terms: Terms): Reader<View> {
  return viewIn({
    release: optional(oneOf(terms.release), terms.release),
    date: optional(instant(terms), terms.present),
    pace: optional(paceOrFlow(lengthOfTime(terms)), STILL),
  });
}
