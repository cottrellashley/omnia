import { directionOf } from '../../../contract/directions.ts';
import type { Feature, Geography } from '../../../contract/geography.ts';
import type { Pair } from '../../../contract/places.ts';
import type { Calendar } from '../../../contract/time/calendar.ts';
import { type CompiledGeography, readGeography } from '../../../engine/act/dated.ts';
import { type Destination, events, sequence, subjects } from './chronicle.ts';
import crossing from './crossing.json' with { type: 'json' };
import district from './district.json' with { type: 'json' };
import { collection } from './records.ts';

/** Keep the original seven links, days and article ids. The other collections have scoped ids. */
export const revolution: Geography = {
  version: 1,
  id: 'on',
  title: collection.name,
  description: collection.question,
  features: sequence.map((e) => ({
    id: e.id,
    title: e.place,
    text: e.text,
    kind: 'point',
    from: e.date,
    at: [e.lon, e.lat],
  })),
};
// Export the dated facts of one account. The first mark can stand for an event
// in the person's life without asserting their presence at that exact spot.
export function storyPlaces(id: string): Geography | undefined {
  const story = subjects.get(id);
  const stops = sequence.filter((e) => e.story === id);
  if (!story || !stops.length) return;
  return {
    version: 1,
    id,
    title: story.title,
    description: `${story.lead} Each point records an event. No path between them is known from this file.`,
    features: stops.map((e) => ({
      kind: 'point',
      id: e.id,
      title: e.place,
      from: e.date,
      at: [e.lon, e.lat],
      text: `${e.title}. ${e.text} ${e.extent}.`,
      source: e.sources.map(([name, url]) => `${name} · ${url}`).join(' / '),
    })),
  };
}

export const published: readonly Geography[] = [revolution, district as Geography, crossing as Geography];
/** Only reviewed catalogue entries can carry clickable links. Files supply plain source text. */
export const citations = new Map<Geography, readonly [string, string][]>([
  [
    district as Geography,
    [
      [
        'City of Alexandria · Stop 4',
        'https://www.alexandriava.gov/historic-sites/african-american-heritage-trail-north-waterfront-route',
      ],
      [
        'Proclamation 48',
        'https://www.presidency.ucsb.edu/documents/proclamation-48-announcement-vote-retrocede-the-county-alexandria-the-state-virginia',
      ],
    ],
  ],
]);
export let personal: Geography | undefined;
export function replacePersonal(value?: Geography) {
  personal = value;
}
export function collections() {
  return personal ? [...published, personal] : published;
}
export function keyOf(module: Geography) {
  return published.includes(module) ? module.id : 'local';
}
export function pageKey(module: Geography, feature: Feature) {
  return module === revolution ? feature.id : `${keyOf(module)}/${feature.id}`;
}

export function articleFor(key: string) {
  const [prefix, id] = key.split('/');
  if (!id) return;
  const module = collections().find((m) => m !== revolution && keyOf(m) === prefix);
  const feature = module?.features.find((f) => f.id === id);
  if (module && feature && pageKey(module, feature) === key) return { module, feature };
  return undefined;
}

export const startOf = (f: Feature) => (f.kind === 'track' ? f.stops[0]?.date : f.from);

export interface Stop extends Destination {
  readonly feature: Feature;
  readonly date: string;
  readonly key: string;
  readonly battle: boolean;
  readonly color: string;
  readonly subtitle: string;
}
export interface Atlas {
  readonly data: CompiledGeography;
  readonly module: Geography;
  readonly stops: readonly Stop[];
  readonly span: string;
  readonly end: number;
}

// Choose the same framing for every phase of a local campaign. A traveller crossing
// continents gets a closer view of each stop. Average unit directions across the date line.
function framing(features: readonly Feature[]) {
  const points = features.flatMap((f) =>
    f.kind === 'track' ? f.stops.map((s) => s.at) : f.kind === 'point' ? [f.at] : [...f.points],
  );
  let x = 0,
    y = 0,
    z = 0;
  const normals = points.map((p) => directionOf(p));
  for (const [a, b, c] of normals) {
    x += a;
    y += b;
    z += c;
  }
  const degrees = 180 / Math.PI;
  const at: Pair = [Math.atan2(y, x) * degrees, Math.atan2(z, Math.hypot(x, y)) * degrees];
  const [a, b, c] = directionOf(at);
  let radius = 0;
  for (const [i, j, k] of normals) radius = Math.max(radius, Math.hypot(i - a, j - b, k - c) * 6_371_008);
  return { at, width: Math.min(20_000_000, Math.max(35_000, radius * 3.4)) };
}
const colors = ['#72e1ef', '#ffad86', '#d9bbff', '#c6ee9a', '#ffce73'];
export function makeAtlas(module: Geography, calendar: Calendar, prepared?: CompiledGeography): Atlas {
  const data = prepared ?? readGeography(module, calendar).value;
  if (!data) throw new Error(`Check the geography in ${module.title}.`);
  const stops: Stop[] = [];
  const groups = new Map<string, string>();
  const hasShapes = module.features.some((f) => f.kind === 'area' || f.kind === 'line');
  const frame = framing(module.features);
  for (const entry of data.entries) {
    const f = entry.feature;
    const original = module === revolution ? events.get(f.id) : undefined;
    const battle = subjects.get(original?.story ?? '')?.kind === 'Battle';
    const group = f.group;
    if (group && !groups.has(group)) groups.set(group, colors[groups.size % colors.length] ?? '');
    const color = (group && groups.get(group)) || (battle ? '#ffaf88' : '#ffda8e');
    const local = hasShapes && frame.width < 9_000_000;
    const focus = local ? frame : framing([f]);
    entry.days.forEach((day, i) => {
      const step = f.kind === 'track' ? f.stops[i] : undefined;
      const date = step?.date ?? startOf(f);
      if (!date) return;
      const [lon, lat] = !local && step ? step.at : f.kind === 'point' && !local ? f.at : focus.at;
      const kind = { area: 'Region', track: 'Estimated path', point: 'Place', line: 'Line' }[f.kind];
      stops.push({
        feature: f,
        atMidnight: f.kind === 'track',
        day,
        date,
        color,
        battle,
        key: pageKey(module, f),
        event: { lon, lat, story: original?.story ?? '' },
        subtitle: original?.title ?? [kind, group].filter(Boolean).join(' · '),
        ...(!original && {
          width: local ? frame.width : f.kind === 'point' ? 720_000 : Math.min(6_400_000, focus.width),
        }),
      });
    });
  }
  // Prefer the event itself over a coincident arrival. Both stay in the list.
  stops.sort(
    (a, b) => a.day - b.day || Number(b.feature.kind === 'point') - Number(a.feature.kind === 'point'),
  );
  const first = stops[0],
    last = stops.at(-1);
  if (!first || !last) throw new Error('Add a place or date to this module.');
  const span = Array.from(new Set([first.date.slice(0, 4), last.date.slice(0, 4)])).join(' – ');
  return { module, data, stops, span, end: module === revolution ? last.day + 1 : Infinity };
}
