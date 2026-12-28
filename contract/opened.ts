import { groundsOf, hasGround } from './fit/ground.ts';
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
export function openedIn(view: View, release: Omit<Release, 'clocks'>): Reading<View> {
  const faults = [...notInRelease(view, release)];
  return faults.length > 0 ? { faults } : { value: { ...view, release: release.name } };
}

/**
 * What is wrong with a view, as far as the way to its thing can tell. That is the outside of each thing on it, from the
 * root of the tree down to the chosen one. The way is empty where the release has no page for that thing.
 *
 * A view that keeps another thing in detail since a click names two things. So the way to that one is asked for as well.
 */
export function faultsOnWay(
  view: View,
  way: readonly Outside[],
  wayToKept: readonly Outside[] = [],
): readonly Fault[] {
  return [...faultsOfChosen(view, way), ...faultsOfKept(view, wayToKept)];
}

function faultsOfKept({ kept }: View, way: readonly Outside[]): readonly Fault[] {
  if (!kept || way.some(({ id }) => id === kept.thing)) return [];
  const said = `This release holds no "${kept.thing}", which a click is said to have kept in detail. Correct the id, or leave out what is kept.`;
  return [{ path: ['kept', 'thing'], said }];
}

function faultsOfChosen(view: View, way: readonly Outside[]): readonly Fault[] {
  const outsides = new Map(way.map((outside) => [outside.id, outside]));
  if (!outsides.has(view.chosen)) {
    const said = `This release holds no "${view.chosen}". Correct the id, or choose another thing.`;
    return [{ path: ['chosen'], said }];
  }
  const { under } = groundsOf(outsides, (id) => hasGround(outsides.get(id)?.body?.phases));
  const hasPlate = (body: Id, plate: string) => {
    const { maps = [] } = outsides.get(body) ?? {};
    return maps.some(({ plates }) => plates.some(({ name }) => name === plate));
  };
  return [...offTheGround(view, under, hasPlate)];
}

/**
 * What a view asks for that its release does not have: a width that lies off its ruler, a date outside its time, or a
 * layer that no map of it shows when asked.
 */
export function* notInRelease(
  { width, away, kept, date, layers }: View,
  {
    calendar,
    start,
    present,
    ruler,
    layers: known,
  }: Pick<Release, 'calendar' | 'start' | 'present' | 'ruler' | 'layers'>,
): Iterable<Fault> {
  const widths = [
    { path: ['width'], length: width },
    { path: ['away', 'since'], length: away?.since },
    { path: ['away', 'before'], length: away?.before },
    { path: ['kept', 'since'], length: kept?.since },
  ];
  for (const { path, length } of widths) {
    if (length === undefined || (ruler.smallest <= length && length <= ruler.largest)) continue;
    const said = `This width lies off the ruler, which runs from ${ruler.smallest} to ${ruler.largest} metres. Give one on it.`;
    yield { path, said };
  }
  if (compareDates(date, start) < 0 || compareDates(present, date) < 0) {
    const { value: words } = calendarOf(calendar);
    const said = `This date lies outside the release, which runs from ${words?.inWords(start)} to ${words?.inWords(present)}. Give one within it.`;
    yield { path: ['date'], said };
  }
  for (const layer of layers) {
    if (known.includes(layer)) continue;
    const said = `No map has a layer "${layer}" that is shown only when asked. Correct the name, or leave it out.`;
    yield { path: ['layers', layer], said };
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
  } else if (pin.rides && !hasPlate(body, pin.rides)) {
    const said = `No map of "${body}" has a plate "${pin.rides}". Correct the name, or let the place ride none.`;
    yield { path: ['pin', 'rides'], said };
  }
}
