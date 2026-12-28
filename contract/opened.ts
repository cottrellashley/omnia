import { groundsOf } from './fit/ground.ts';
import type { Id } from './names.ts';
import type { Outside } from './outside.ts';
import type { Fault, Reading } from './reading.ts';
import type { Release } from './release.ts';
import { calendarOf } from './time/calendar.ts';
import { compareDates } from './time/dates.ts';
import type { View } from './view.ts';

/*
 * Whether a view fits the release that it is to be shown in. A link, or an action that opens a view, can ask for
 * anything that has the form of one. Decision note D-0043 says what is done with one that does not fit.
 */

/**
 * A view as it opens in a release, or what is wrong with it as far as the root of that release can tell. The view may
 * have been made in another release. Opened, it names this one, because its pages are looked up there.
 */
export function openedIn(view: View, release: Release): Reading<View> {
  const faults = [...pastTheEnds(view, release)];
  return faults.length > 0 ? { faults } : { value: { ...view, release: release.name } };
}

/**
 * What is wrong with a view, as far as the way to its thing can tell. That is the outside of each thing on it, from the
 * root of the tree down to the chosen one. The way is empty where the release has no page for that thing.
 */
export function faultsOnWay(view: View, way: readonly Outside[]): readonly Fault[] {
  const outsides = new Map(way.map((outside) => [outside.id, outside]));
  if (!outsides.has(view.chosen)) {
    const said = `This release holds no "${view.chosen}". Correct the id, or choose another thing.`;
    return [{ path: ['chosen'], said }];
  }
  const { under } = groundsOf(outsides, (id) => (outsides.get(id)?.phases ?? []).length > 0);
  const hasPlate = (body: Id, plate: string) => {
    const { maps = [] } = outsides.get(body) ?? {};
    return maps.some(({ plates }) => plates.some(({ name }) => name === plate));
  };
  return [...offTheGround(view, under, hasPlate)];
}

/** Each width in a view that lies off the ruler of its release, and each date in it that lies outside its time. */
export function* pastTheEnds(
  { width, away, date, pin }: View,
  { calendar, start, present, ruler }: Pick<Release, 'calendar' | 'start' | 'present' | 'ruler'>,
): Iterable<Fault> {
  const widths = [
    { path: ['width'], length: width },
    { path: ['away', 'since'], length: away?.since },
  ];
  for (const { path, length } of widths) {
    if (length === undefined || (ruler.smallest <= length && length <= ruler.largest)) continue;
    const said = `This width lies off the ruler, which runs from ${ruler.smallest} to ${ruler.largest} metres. Give one on it.`;
    yield { path, said };
  }
  const dates = [
    { path: ['date'], day: date },
    { path: ['pin', 'rides', 'on'], day: pin.rides?.on },
  ];
  for (const { path, day } of dates) {
    if (!day || (compareDates(start, day) <= 0 && compareDates(day, present) <= 0)) continue;
    const { value: words } = calendarOf(calendar);
    const said = `This date lies outside the release, which runs from ${words?.inWords(start)} to ${words?.inWords(present)}. Give one within it.`;
    yield { path, said };
  }
}

/** What is wrong with the pin of a view. A place needs ground to lie on, and rides a plate of that ground or none. */
export function* offTheGround(
  { chosen, pin }: View,
  under: (id: Id) => Id | undefined,
  hasPlate: (body: Id, plate: string) => boolean,
): Iterable<Fault> {
  if (pin.follows === 'body') return;
  const body = under(chosen);
  if (body === undefined) {
    const said = `"${chosen}" has no ground, so the pin can follow no place on it. Let it follow the body.`;
    yield { path: ['pin', 'follows'], said };
  } else if (pin.rides && !hasPlate(body, pin.rides.plate)) {
    const said = `No map of "${body}" has a plate "${pin.rides.plate}". Correct the name, or let the place ride none.`;
    yield { path: ['pin', 'rides', 'plate'], said };
  }
}
