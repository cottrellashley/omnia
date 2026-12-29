import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import { shelfIn } from '../../cook/shelf.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { type OpenRelease, openRelease } from './release.ts';
import { openScreen } from './screen.ts';
import { WINDOW } from './steps.ts';

/*
 * `npm run faces -- mars pluto`: draws things out of a world that is cooked already, each from the side that its lamp
 * lights. A picture shows three beside each other: the thing before any tile of its map is here, the thing with all of
 * them, and eight times the difference. Docs: docs/handoff/planets.md.
 */

const { values: asked, positionals: names } = parseArgs({
  allowPositionals: true,
  options: {
    /** The folder of the cooked world. `npm run build` puts our own universe here. */
    cooked: { type: 'string', default: 'dist/worlds/cosmos' },
    /** So many radii of the thing the picture is wide. */
    radii: { type: 'string', default: '3' },
    /** The date, in days since the beginning of the year 2000. Without it, it is that of the first view. */
    day: { type: 'string' },
    /** The folder that the pictures go into. */
    into: { type: 'string', default: 'cooked/faces' },
  },
});

/** The eye is tried at so many degrees round a thing, and at these over and under its middle. */
const [ROUND, OVER] = [20, [-15, 15]] as const;

/** Straight from the lamp nothing has a shadow, so the lamp stands a little beside the eye: this is the cosine between them. */
const BESIDE = 0.93;

const repository = resolve(import.meta.dirname, '../..');
const cooked = resolve(repository, asked.cooked);
const into = resolve(repository, asked.into);
const shelf = shelfIn(join(cooked, 'pages'));
const release = await openRelease(shelf, basename(cooked));
const screen = await openScreen(repository, shelf);
mkdirSync(into, { recursive: true });
try {
  for (const name of names) {
    const id = (name.includes(':') ? name : `block:${basename(cooked)}/${name}`) as Id;
    await release.bring(id);
    const { view, plan } = await litSideOf(release, id);
    const before = planOf({ ...release.known, isHeld: () => false }, view, WINDOW);
    const file = join(into, `${basename(id)}.png`);
    writeFileSync(file, await screen.show({ where: '', mayJump: 0, before, after: plan }));
    console.log(`${id}: ${file}`);
  }
} finally {
  await screen.close();
}

/** The view of a thing from where most of what is seen of it lies in the light of its brightest lamp. */
async function litSideOf({ known, planned }: OpenRelease, id: Id): Promise<{ view: View; plan: Plan }> {
  const { firstView } = known.release;
  const radius = known.outside(id)?.body?.phases.at(-1)?.radius;
  if (radius === undefined) throw new Error(`This world holds no body "${id}".`);
  const date = asked.day === undefined ? firstView.date : { day: Number(asked.day), nanoseconds: 0 };
  let best: { view: View; plan: Plan; lit: number } | undefined;
  for (let round = -180; round < 180; round += ROUND) {
    for (const over of OVER) {
      const view: View = {
        ...firstView,
        chosen: id,
        width: Number(asked.radii) * radius,
        date,
        pin: { follows: 'body' },
        angles: { stars: [round, over] },
      };
      const plan = await planned(view, WINDOW);
      const lit = litIn(plan, id);
      if (!best || (lit > best.lit && lit < BESIDE)) best = { view, plan, lit };
    }
  }
  if (!best) throw new Error('No side was looked at.');
  return best;
}

/** How straight the brightest lamp shines on the side of a thing that is seen: 1 from behind the eye, -1 from behind the thing. */
function litIn({ lamps, things }: Plan, id: Id): number {
  const [lamp] = lamps.toSorted((one, other) => other.watts - one.watts);
  const at = things.find(({ thing }) => thing === id)?.at;
  if (!lamp || !at) return -1;
  const [across, up, toEye] = [0, 1, 2].map((axis) => (lamp.at[axis] ?? 0) - (at[axis] ?? 0));
  return (toEye ?? 0) / Math.hypot(across ?? 0, up ?? 0, toEye ?? 0);
}
