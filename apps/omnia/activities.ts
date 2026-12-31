/** Discovery metadata only. Each activity opens its own retained page in the Tile. */
export interface Activity {
  readonly id: string;
  readonly kind: 'Lesson' | 'Simulation' | 'Plate' | 'Journey';
  readonly title: string;
  readonly keywords: string;
  readonly cover: string;
}

// Only a site packaged with the lesson files can offer a link into them.
const learn = {
  id: 'learn',
  kind: 'Plate',
  title: 'Theory Space',
  keywords: 'learn context ideas lessons learning paths mathematics topology geometry physics fields theory',
  cover: 'block:cosmos/universe',
} as const satisfies Activity;
const available = typeof document !== 'undefined' && document.querySelector('meta[name="omnia-tile"]');

export const activities = [
  ...(available ? [learn] : []),
  {
    id: 'daylight',
    kind: 'Lesson',
    title: 'Catch the midnight Sun',
    keywords: 'interactive Earth daylight polar night latitude solstice seasons solar time',
    cover: 'block:cosmos/sun',
  },
  {
    id: 'echo',
    kind: 'Simulation',
    title: 'How far can light travel?',
    keywords: 'interactive stars mirror pulse distance speed echo',
    cover: 'block:cosmos/near-stars',
  },
] as const satisfies readonly Activity[];

export function activity(id?: string) {
  return activities.find((item) => item.id === id);
}

export function matchesActivity(item: Activity, query: string) {
  const text = [item.kind, item.title, item.keywords].join(' ').toLowerCase();
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
