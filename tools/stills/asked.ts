import { readFileSync } from 'node:fs';
import { linkOf, readLink } from '../../contract/link.ts';
import { openedIn } from '../../contract/opened.ts';
import type { Release } from '../../contract/release.ts';
import type { View } from '../../contract/view.ts';

/** The world whose pictures are asked for, as the root of it tells. */
type World = Omit<Release, 'clocks'>;

/** A picture that is asked for: how its file is called, and what it shows. */
export interface Asked {
  readonly name: string;
  readonly view: View;
}

/**
 * Reads what pictures are asked for. Each is the link of a view, as it stands behind the # of the page. A file whose name
 * ends in .json may hold many of them, by the names that their files are to have. What a link leaves out is as in the
 * first view of the world, so `width=3e21` alone is a link. One that the page would refuse is refused here in the same
 * words, or a picture would show what nobody can go to.
 */
export function stillsAsked(given: readonly string[], world: World): readonly Asked[] {
  return given.flatMap((one, at) => {
    const links = one.endsWith('.json')
      ? (Object.entries(JSON.parse(readFileSync(one, 'utf8'))) as [string, string][])
      : [[String(at + 1), one] as const];
    return links.map(([name, link]) => ({ name, view: viewOf(link, world) }));
  });
}

function viewOf(link: string, world: World): View {
  const words = new URLSearchParams(linkOf({ ...world.firstView, release: world.name }));
  const own = new URLSearchParams(link.replace(/^.*#/, ''));
  for (const field of new Set(own.keys())) words.delete(field);
  for (const [field, word] of own) words.append(field, word);
  const read = readLink(words.toString());
  const { value, faults } = read.value ? openedIn(read.value, world) : read;
  if (value) return value;
  throw new Error(`"${link}" leads to no picture. ${faults.map(({ said }) => said).join(' ')}`);
}
