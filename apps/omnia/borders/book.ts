import type { chapters } from '../pages/chapters.ts';
import { lastYear, yearName } from './dates.ts';
import type { BorderIndex, Polity } from './records.ts';

type Chapter = (typeof chapters)[string];

const accounts = new Map<string, { lead: string; tryIt: string; source: [string, string]; next: string }>([
  [
    'sumerian-city-states',
    {
      lead: 'One outline gathers rival cities in southern Mesopotamia. Around 2900 BC each city had its own rulers. The kings of Akkad later conquered the region.',
      tryIt:
        'Look for the Sumerian cities at 2300 BC, then at 2200 BC and 2100 BC. Their shared name disappears from the map and returns.',
      source: [
        'The Met · The Akkadian Period',
        'https://www.metmuseum.org/essays/the-akkadian-period-ca-2350-2150-b-c',
      ],
      next: 'akkadian-empire',
    },
  ],
]);

const sources: Chapter['sources'] = [
  ['Seshat · Cliopatria v0.2.2', 'https://github.com/Seshat-Global-History-Databank/cliopatria/tree/v0.2.2'],
  ['J. S. Bennett and colleagues · How the maps were made', 'https://doi.org/10.1038/s41597-025-04516-9'],
  ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
];

function listing(p: Polity, names: Map<string, string>) {
  const last = Math.min(lastYear, p.to - 1);
  const dates = p.from === last ? yearName(last) : `${yearName(p.from)} – ${yearName(last)}`;
  const region = p.region.replaceAll('-', ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  const groups = (p.of ?? []).flatMap((key) => {
    const name = names.get(key);
    return name && name !== p.name ? [name] : [];
  });
  return {
    id: `border/${p.id}`,
    title: p.name,
    field: `Borders · ${region} · ${dates}`,
    words: [p.id.replaceAll('-', ' '), ...groups],
    polity: p,
    groups,
    last,
  };
}

const entries = new Map<string, ReturnType<typeof listing>>();

let registered: BorderIndex | undefined;

/** The catalogue is optional. Only entries with their own outlines have a destination. */
export function registerBorders(index: BorderIndex) {
  if (registered === index) return;
  registered = index;
  entries.clear();
  const names = new Map(index.polities.map((p) => [p.id, p.name]));
  for (const p of index.polities) {
    if (p.whole) continue;
    const item = listing(p, names);
    entries.set(item.id, item);
  }
}

export function borderEntries() {
  return entries.values();
}

export function borderEntry(id: string) {
  return entries.get(id);
}

export function borderChapter(id: string): (Chapter & { credit: string }) | undefined {
  const entry = borderEntry(id);
  if (!entry) return;
  const { title, field, polity, last, groups } = entry;
  const account = accounts.get(polity.id);
  const range =
    polity.from === last
      ? 'Cliopatria maps this name for a single year.'
      : 'These dates mark the first and last maps under this name. There may be gaps in between.';
  const related = groups.length
    ? ` The atlas also lists it under ${new Intl.ListFormat('en-GB').format(groups)}.`
    : '';
  const recent = last === lastYear ? ' The atlas carries its 2014 outlines forward through 2024.' : '';
  return {
    name: title,
    field,
    lead: (account?.lead ?? range) + related + recent,
    question: 'How certain is the border?',
    text: 'Each line shows one reconstruction of the territory. Historians can disagree about where authority reached. The atlas leaves disputes unmarked, and a blank area can mean that evidence is missing.',
    credit:
      'Outlines from the Seshat Global History Databank, simplified by Context Space and adapted for Omnia.',
    ...(account ? { caption: account.tryIt } : {}),
    sources: account ? [account.source, ...sources] : sources,
    next: account ? [`border/${account.next}`] : [],
  };
}
