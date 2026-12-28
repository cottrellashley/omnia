import type { LayerOutlines, OutlinesFrom } from '../../contract/outlines.ts';
import { VERSION } from '../../contract/pages.ts';
import type { MapLayer } from '../../contract/parts.ts';
import type { Calendar } from '../../contract/time/calendar.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Block, MapInBlock } from '../block.ts';
import { contentPage, type PageFile } from '../page.ts';
import { inKiB } from '../words.ts';

/** What one page of outlines holds: all that some layers of a map show, from a date up to the next such page. */
export interface OutlinesOnPage {
  readonly from: ExactDate;
  readonly layers: readonly LayerOutlines[];
}

const MOST_KIB = limits.line.outlines.atMostKiB;

/** Whether the plates of a layer can carry the place under the eye: it moves, and every view shows it. */
function carriesPlaces({ change, shown }: MapLayer): boolean {
  return change === 'moves' && shown === 'always';
}

/**
 * The outlines of all the layers of a map that can carry the place under the eye, from the lowest layer up, and cut into
 * pages by date. Each page begins with what every layer shows on its first date.
 */
export function outlinesIn(block: Block, map: MapInBlock): OutlinesOnPage[] {
  const { start } = map.life ?? block.thing(map.of).life;
  const layers = map.layers.filter(carriesPlaces).map(({ name, keys }): LayerOutlines => {
    return { layer: name, keys: keys.map(({ date, shapes }) => ({ from: (date ?? start).date, shapes })) };
  });
  const starts = layers.length === 0 ? [] : startsOf(layers, start.date);
  return starts.map((from, at) => ({
    from,
    layers: layers.map(({ layer, keys }) => ({ layer, keys: keysIn(keys, from, starts[at + 1]) })),
  }));
}

/**
 * The dates on which a page begins. A page takes in one date after another, for as long as it stays within its limit
 * before it is packed. How small it is packed counts for nothing here, because two machines may pack one page to two
 * sizes, and both have to cut in the same places.
 */
function startsOf(layers: readonly LayerOutlines[], first: ExactDate): ExactDate[] {
  const weighed = layers.map(({ keys }) => {
    return keys.map(({ from, shapes }) => ({ from, bytes: Buffer.byteLength(JSON.stringify(shapes)) }));
  });
  const later = weighed.flat().filter(({ from }) => compareDates(first, from) < 0);
  const starts = [first];
  const shownOn = (date: ExactDate) => {
    return sum(weighed.map((keys) => keys.findLast(({ from }) => compareDates(from, date) <= 0)?.bytes ?? 0));
  };
  let bytes = shownOn(first);
  for (const { date, more } of byDate(later)) {
    bytes += more;
    if (bytes <= MOST_KIB * 1024) continue;
    starts.push(date);
    bytes = shownOn(date);
  }
  return starts;
}

/** How many bytes come in on each date, in order of date. */
function byDate(keys: readonly { readonly from: ExactDate; readonly bytes: number }[]) {
  const dates: { readonly date: ExactDate; more: number }[] = [];
  for (const { from, bytes } of keys.toSorted((a, b) => compareDates(a.from, b.from))) {
    const last = dates.at(-1);
    if (last && compareDates(last.date, from) === 0) last.more += bytes;
    else dates.push({ date: from, more: bytes });
  }
  return dates;
}

/** The keys of a layer that show anything from one date up to another, or for good. */
function keysIn(keys: readonly OutlinesFrom[], from: ExactDate, to: ExactDate | undefined): OutlinesFrom[] {
  const first = keys.findLastIndex((key) => compareDates(key.from, from) <= 0);
  return keys.slice(Math.max(first, 0)).filter((key) => !to || compareDates(key.from, to) < 0);
}

function sum(numbers: readonly number[]): number {
  return numbers.reduce((sum, number) => sum + number, 0);
}

/** A page with outlines of a map, whole. */
export function pageOfOutlines(
  { of, name: part }: Pick<MapInBlock, 'of' | 'name'>,
  layers: readonly LayerOutlines[],
): Promise<PageFile> {
  return contentPage({ contract: VERSION, holds: 'outlines', of, part, entries: layers.length }, layers, []);
}

/**
 * What is wrong with a page of outlines where it is too large. Only one that could not be cut any further can be: all of
 * it shows on the date on which it begins. It names the heaviest layer first.
 */
export async function outlinesTooLarge(
  map: Pick<MapInBlock, 'of' | 'name'>,
  { from, layers }: OutlinesOnPage,
  { file }: PageFile,
  calendar: Calendar | undefined,
): Promise<string | undefined> {
  if (file.length <= MOST_KIB * 1024) return undefined;
  const alone = await Promise.all(
    layers.map(async (layer) => {
      const { file } = await pageOfOutlines(map, [layer]);
      return { name: layer.layer, bytes: file.length };
    }),
  );
  return [
    `The outlines of the map "${map.name}" of "${map.of}" take ${inKiB(file.length)} on ${calendar?.inWords(from)}, and one page of them may take no more than ${MOST_KIB} KiB.`,
    'Whoever moves the date waits for this page to know which plate lies under the eye. Each layer takes, by itself:',
    ...alone.toSorted((a, b) => b.bytes - a.bytes).map(({ name, bytes }) => `  ${inKiB(bytes)}  "${name}"`),
    'Give the heaviest layer outlines with fewer corners on that date.',
  ].join('\n');
}
