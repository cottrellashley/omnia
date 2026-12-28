/* Which world the page opens. The build writes into the page which worlds it has cooked beside it. */

/** The worlds that a person sees while working on the pages. No build has told of any then. */
const TINY = ['one', 'two'];

/**
 * The world that is asked for, and the one that is opened. It is the one that `?world=` names. Without that it is the one
 * that the link behind the address was made in, and without a link the first of the site. A world that does not lie on
 * the site cannot be opened, and another one takes its place.
 */
export function worldFor(named: string | null, linked: string | undefined) {
  const there = told('worlds')?.split(' ') ?? TINY;
  const wanted = named ?? linked ?? told('world') ?? (there[0] as string);
  return { wanted, world: there.includes(wanted) ? wanted : (there[0] as string) };
}

function told(name: string): string | undefined {
  return document.querySelector<HTMLMetaElement>(`meta[name=${name}]`)?.content;
}
