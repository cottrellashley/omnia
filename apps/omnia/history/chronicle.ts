import type { Calendar } from '../../../contract/time/calendar.ts';
import { STILL } from '../../../contract/time/pace.ts';
import type { Action, PlaceToSee } from '../../../engine/act/actions.ts';
import type { Shown } from '../../../engine/act/notices.ts';
import { episodes, stories } from './records.ts';
import type { Episode } from './types.ts';

export const earth = 'block:cosmos/earth';
export const subjects = new Map(stories.map((story) => [story.id, story]));
export const events = new Map(episodes.map((event) => [event.id, event]));
export const sequence = [...episodes].sort((a, b) => a.date.localeCompare(b.date));

const dates = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export const dated = (event: Episode) => dates.format(new Date(`${event.date}T00:00Z`));

export function inCalendar(calendar: Calendar) {
  return sequence.map((event) => {
    const { value, fault } = calendar.read(event.date);
    if (!value) throw new Error(fault);
    return { event, day: value.from.day };
  });
}
export type Entry = ReturnType<typeof inCalendar>[number];

/**
 * A trail of evidence over the span of the collection. A place remains a past stop until the
 * collection ends. Only a mark on its own day is current. No position is inferred between stops.
 */
export function through(entries: readonly Entry[], day: number): readonly Entry[] {
  const last = entries.at(-1);
  if (!last || day > last.day) return [];
  return entries.filter((entry) => entry.day <= day);
}

/** A day has no documented hour. Pick daylight for viewing and leave time stopped. */
export function visitActions({ event, day }: Entry) {
  const hour = Math.max(0, Math.min(23, Math.round(12 - event.lon / 15)));
  const place: PlaceToSee = {
    on: earth,
    at: [event.lon, event.lat],
    width: subjects.get(event.story)?.kind === 'Battle' ? 720_000 : 6_400_000,
  };
  return [
    { pace: STILL },
    { pick: 'nothing' },
    { date: { day, nanoseconds: hour * 3_600_000_000_000 } },
    { fly: { place } },
  ] as const satisfies readonly Action[];
}

/** Below this width the visitor may be on a street or inside a sample. */
export const mapWidth = 12_000;

interface Visit {
  readonly first: readonly Action[];
  /** Apply once, as an answer to this picture. Discard on another move. */
  after?(notice: Shown): Action | undefined;
}

/** Leave a sample or street at its own date, while it still exists. No timer guesses when the flight ends. */
export function visitFrom(from: Shown, entry: Entry): Visit {
  const actions = visitActions(entry);
  const [stop, clear, date, flight] = actions;
  const { place } = flight.fly;
  const here =
    from.view.chosen === place.on || from.around.some((step) => step.thing === place.on && !step.isElsewhere);
  // In deep time the destination may have no ground yet. Come forward to the event before flying.
  if (!here || from.chosen.state !== 'there' || from.view.date.day < entry.day || from.view.width >= mapWidth)
    return { first: actions };
  const started = from.picture;
  return {
    first: [stop, clear, flight],
    after({ picture, view, settled }) {
      const point = view.angles.ground;
      if (
        picture <= started ||
        settled !== 'yes' ||
        view.chosen !== place.on ||
        view.width !== place.width ||
        !point
      )
        return;
      // A flight can round the angles slightly as it turns the globe.
      if (Math.abs(point[0] - place.at[0]) > 1e-7 || Math.abs(point[1] - place.at[1]) > 1e-7) return;
      return date;
    },
  };
}
