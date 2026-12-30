import type { Terrain } from '../../engine/act/threads.ts';

/* Which world the page opens. The build writes into the page which worlds it has cooked beside it. */

/** The worlds that a person sees while working on the pages. No build has told of any then. */
const TINY = ['one', 'two'];

/**
 * The world that is asked for, the one that is opened, and where that lies. It is the one that `?world=` names. Without
 * that it is the one that the link behind the address was made in, and without a link the first of the site. A world that
 * does not lie on the site cannot be opened, and another one takes its place.
 *
 * The build writes a revision beside the name of each world. It goes along in the address, so that nobody who was here
 * before gets the directory of an older one.
 */
export function worldFor(named: string | null, linked: string | undefined) {
  const revisions = new Map<string, string>();
  for (const [name = '', revision = ''] of (told('worlds')?.split(' ') ?? TINY).map((one) =>
    one.split('='),
  )) {
    revisions.set(name, revision);
  }
  const [first = ''] = revisions.keys();
  const wanted = named ?? linked ?? told('world') ?? first;
  const world = revisions.has(wanted) ? wanted : first;
  const revision = revisions.get(world);
  return { wanted, world, at: `/worlds/${world}/${revision ? `?revision=${revision}` : ''}` };
}

/** Only the published survey has this body's coordinate system. Tiny worlds remain self-contained. */
export function terrainFor(world: string): Terrain | undefined {
  if (world !== 'cosmos') return;
  return {
    thing: 'block:cosmos/earth',
    base: 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/',
    survey: { url: new URL('./world-relief.bin', import.meta.url).href, columns: 2160, rows: 1080 },
    ages: {
      url: new URL('./relief-ages.bin', import.meta.url).href,
      columns: 360,
      rows: 180,
      count: 109,
      firstDay: 0,
      stepDays: -5_000_000 * 365.2425,
    },
  };
}

function told(name: string): string | undefined {
  return document.querySelector<HTMLMetaElement>(`meta[name=${name}]`)?.content;
}
