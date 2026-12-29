import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Compared } from './page/page.ts';
import type { Screen } from './screen.ts';
import { drawnBy, type Step } from './steps.ts';

/* What came out of the steps that were drawn before. A step is drawn again only if its pictures could come out otherwise. */

/** All that a picture of a plan leans on in this repository, besides the plan. */
const DRAWS = [
  'engine/draw',
  'engine/gpu',
  'engine/plan',
  'engine/shared',
  'engine/stages',
  'kit',
  'tools/browser',
  'tools/prove/compare.ts',
  'tools/prove/page',
  'tools/prove/screen.ts',
  'package-lock.json',
];

interface Remembering {
  /**
   * The same screen, which draws no step a second time. It writes each one down at once, so a proof that is stopped goes on
   * where it was.
   */
  readonly screen: Screen;
  /** How many steps were drawn, and how many were known. */
  readonly count: { drawn: number; known: number };
  /** Forgets whatever nobody asked for this time. */
  forget(): void;
}

export function remembering(screen: Screen, path: string, repository: string): Remembering {
  const drawing = versionOf(repository);
  const known = new Map(
    existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as [string, Compared][]) : [],
  );
  const asked = new Map<string, Compared>();
  const count = { drawn: 0, known: 0 };
  const write = (all: Iterable<[string, Compared]>) => writeFileSync(path, JSON.stringify([...all]));
  return {
    count,
    screen: {
      ...screen,
      async compare(step) {
        const name = nameOf(step, drawing);
        const before = asked.get(name) ?? known.get(name);
        const compared = before ?? (await screen.compare(step));
        asked.set(name, compared);
        count[before ? 'known' : 'drawn'] += 1;
        if (!before) write(new Map([...known, ...asked]));
        return compared;
      },
    },
    forget: () => write(asked),
  };
}

function nameOf({ before, after, theme }: Step, drawing: string): string {
  return createHash('sha256')
    .update(JSON.stringify([drawing, drawnBy(before), drawnBy(after), theme]))
    .digest('hex');
}

function versionOf(repository: string): string {
  const hash = createHash('sha256');
  for (const path of DRAWS.flatMap((path) => filesUnder(join(repository, path)))) {
    hash.update(path.slice(repository.length)).update(readFileSync(path));
  }
  return hash.digest('hex');
}

function filesUnder(path: string): string[] {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path)
    .sort()
    .flatMap((name) => filesUnder(join(path, name)));
}
