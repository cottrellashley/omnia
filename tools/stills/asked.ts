import { readFileSync } from 'node:fs';
import { linkOf, readLink } from '../../contract/link.ts';
import type { View } from '../../contract/view.ts';

/** A picture that is asked for: how its file is called, and what it shows. */
export interface Asked {
  readonly name: string;
  readonly view: View;
}

/**
 * Reads what pictures are asked for. Each is the link of a view, as it stands behind the # of the page. A file whose name
 * ends in .json may hold many of them, by the names that their files are to have. What a link leaves out is as in the
 * first view of the world, so `width=3e21` alone is a link.
 */
export function stillsAsked(given: readonly string[], first: View): readonly Asked[] {
  return given.flatMap((one, at) => {
    const links = one.endsWith('.json')
      ? (Object.entries(JSON.parse(readFileSync(one, 'utf8'))) as [string, string][])
      : [[String(at + 1), one] as const];
    return links.map(([name, link]) => ({ name, view: viewOf(link, first) }));
  });
}

function viewOf(link: string, first: View): View {
  const words = new URLSearchParams(linkOf(first));
  const own = new URLSearchParams(link.replace(/^.*#/, ''));
  for (const field of new Set(own.keys())) words.delete(field);
  for (const [field, word] of own) words.append(field, word);
  const { value, faults } = readLink(words.toString());
  if (value) return { ...value, release: first.release };
  throw new Error(`"${link}" is no link of a view. ${faults.map(({ said }) => said).join(' ')}`);
}
