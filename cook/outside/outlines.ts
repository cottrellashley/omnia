import { goesOver } from '../../contract/change.ts';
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

/**
 * Whether a layer says anything of a place under the eye: its plates may carry that, or it says what a ball is made of
 * there. One that is shown only when asked says neither. What a piece of ground is made of stands on its own pages.
 */
function saysOfPlaces(ofGround: boolean) {
  return ({ change, shown, material }: MapLayer): boolean => {
    return shown !== 'when asked' && (change === 'moves' || (material !== undefined && !ofGround));
  };
}

/**
 * The outlines of all the layers of a map that say anything of a place under the eye, from the lowest layer up, and cut
 * into pages by date. Each page begins with what every layer shows on its first date.
 */
export function outlinesIn(block: Block, map: MapInBlock): OutlinesOnPage[] {
  const { start } = map.life ?? block.thing(map.of).life;
  const saying = [...(map.told ?? []), ...map.layers].filter(
    saysOfPlaces(block.ground(map.of) !== undefined),
  );
  const layers = saying.map((layer) => ({ layer: layer.name, keys: keysOf(layer, start.date) }));
  const starts = layers.length === 0 ? [] : startsOf(layers, start.date);
  return starts.map((from, at) => ({
    from,
    layers: layers.map(({ layer, keys }): LayerOutlines => {
      return { layer, keys: keys.filter(isUsedIn(from, starts[at + 1])).map(({ key }) => key) };
    }),
  }));
}

/** A key of a layer, and the dates between which somebody asks for it. The last one serves for good. */
interface KeyUsed {
  readonly key: OutlinesFrom;
  readonly since: ExactDate;
  readonly until?: ExactDate | undefined;
}

/** The keys of a layer. Where each of them goes over into the next, that one is asked for as soon as the way to it begins. */
function keysOf(layer: MapLayer, start: ExactDate): KeyUsed[] {
  const starts = layer.keys.map(({ date }) => date?.date ?? start);
  return layer.keys.map(({ shapes }, at) => {
    const from = starts[at] ?? start;
    return {
      key: { from, shapes },
      since: (goesOver(layer) ? starts[at - 1] : undefined) ?? from,
      until: starts[at + 1],
    };
  });
}

/** Whether a key is asked for on any date from one up to another, or for good. */
function isUsedIn(from: ExactDate, to: ExactDate | undefined) {
  return ({ since, until }: KeyUsed) => {
    return (!to || compareDates(since, to) < 0) && (!until || compareDates(from, until) < 0);
  };
}

/**
 * The dates on which a page begins. A page takes in one date after another, for as long as it stays within its limit
 * before it is packed. How small it is packed counts for nothing here, because two machines may pack one page to two
 * sizes, and both have to cut in the same places.
 */
function startsOf(layers: readonly { readonly keys: readonly KeyUsed[] }[], first: ExactDate): ExactDate[] {
  const weighed = layers.flatMap(({ keys }) => {
    return keys.map((used) => ({ ...used, bytes: Buffer.byteLength(JSON.stringify(used.key.shapes)) }));
  });
  const later = weighed.filter(({ since }) => compareDates(first, since) < 0);
  const starts = [first];
  const shownOn = (date: ExactDate) => {
    const isAskedFor = ({ since, until }: KeyUsed) => {
      return compareDates(since, date) <= 0 && (!until || compareDates(date, until) < 0);
    };
    return sum(weighed.filter(isAskedFor).map(({ bytes }) => bytes));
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
function byDate(keys: readonly { readonly since: ExactDate; readonly bytes: number }[]) {
  const dates: { readonly date: ExactDate; more: number }[] = [];
  for (const { since, bytes } of keys.toSorted((a, b) => compareDates(a.since, b.since))) {
    const last = dates.at(-1);
    if (last && compareDates(last.date, since) === 0) last.more += bytes;
    else dates.push({ date: since, more: bytes });
  }
  return dates;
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
