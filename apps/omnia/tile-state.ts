import type { Around, Shown } from '../../engine/act/notices.ts';
import { coordinates } from './attention.ts';
import { solarMoment } from './daylight.ts';
import type { Look } from './look.ts';
import { chapters, startingPoints } from './pages/chapters.ts';
import { withoutArticle } from './words.ts';

const earth = 'block:cosmos/earth';

/** A passing pointer can preview a different page. Keep the centre and selection
 * separate so neither a preview nor a lesson changes the visitor's destination. */
export function tileFocus({ view: camera }: Pick<Shown, 'view'>, look: Look) {
  const { view, point, pointed, picked, marked, centre, body } = look;
  const over = !!(pointed || point);
  const subject = pointed ?? (point ? view : (picked ?? view));
  const { id, kind } = subject;
  const selected = !!(picked || marked);
  const where = over ? point : (marked ?? centre);
  const onSurface = where && (id === body || kind === 'place' || point || marked);
  const location = body === earth && where && onSurface ? solarMoment(camera.date, where[0]) : undefined;
  const sky = where && location ? { ...location, latitude: where[1] } : undefined;
  const field =
    onSurface && where ? coordinates(where) : (chapters[id]?.field ?? (kind === 'place' ? 'Geography' : ''));
  const base = over && picked ? picked : view;
  return {
    subject,
    over,
    label: over ? 'Pointing at' : selected ? 'Selected' : 'In view',
    field,
    context: base.id !== id ? base.name : '',
    sky,
    latitude: body === earth ? (marked ?? centre)?.[1] : undefined,
    picture: illustration(id, camera.width),
  } as const;
}

/** The artwork identifies the kind of scene, never a second rendering of the view. */
function illustration(id: string, width: number) {
  if (id === 'block:cosmos/near-stars' || id === 'block:cosmos/sun') return 'stars';
  if (id === 'block:cosmos/milky-way') return 'spiral';
  if (id === 'block:cosmos/universe' || width >= 1e24) return 'web';
  if (width >= 1e19) return 'spiral';
  if (width < 1e-6) return 'matter';
  if (id === 'block:cosmos/solar-system' || id === 'block:cosmos/moon' || width < 1e13) return 'orbits';
  return 'stars';
}

/** Use the authored order on both sides of this scale. A location elsewhere
 * along the ground is not an enclosing scale. */
export function nearbyReadings(notice: Pick<Shown, 'around' | 'view'>, id: string) {
  const path = notice.around.filter((step) => !step.isElsewhere);
  const index = path.findIndex((step) => step.thing === id);
  const nearest =
    index < 0
      ? [...path].sort(
          (a, b) =>
            Math.abs(Math.log(a.width / notice.view.width)) - Math.abs(Math.log(b.width / notice.view.width)),
        )
      : [path[index + 1], path[index - 1], path[index + 2], path[index - 2]];
  const choices = new Map<string, string>();
  function add(key: string, name: string) {
    if (key !== id && !choices.has(key) && choices.size < 2) {
      const bare = withoutArticle(name);
      choices.set(key, bare.charAt(0).toUpperCase() + bare.slice(1));
    }
  }
  for (const key of chapters[id]?.next ?? []) {
    const chapter = chapters[key];
    if (chapter) add(key, chapter.name);
  }
  for (const near of nearest) if (near) add(near.thing, near.name);
  for (const key of startingPoints[notice.view.release] ?? []) {
    const chapter = chapters[key];
    if (chapter) add(key, chapter.name);
  }
  return [...choices];
}

/** Offset in stops from the current miniature. A flight crosses each order of
 * magnitude at the same rate. Never interpolate through a different place. */
export function scaleOffset(around: readonly Around[], index: number, width: number): number {
  const here = around[index];
  if (!here || width === here.width) return 0;
  const direction = width < here.width ? 1 : -1;
  const next = around[index + direction];
  if (!next || next.isElsewhere || direction * (here.width - next.width) <= 0) return 0;
  return direction * Math.min(1, Math.log(width / here.width) / Math.log(next.width / here.width));
}
