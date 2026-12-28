import type { Source } from '../../contract/evidence.ts';

/* Where the pictures of a world come from. Most of those who have made a map ask to be named wherever it is shown. */

/** Lists the sources of a world as soon as somebody opens the list. The build lays them beside the pages of the world. */
export function listSources(list: HTMLDetailsElement, release: string): void {
  const place = element('div');
  list.append(place);
  let isHere = false;
  list.addEventListener('toggle', async () => {
    if (isHere || !list.open) return;
    const answer = await fetch(new URL('sources.json', release)).catch(() => undefined);
    isHere = answer?.ok === true;
    const sources = isHere ? ((await answer?.json()) as readonly Source[]) : [];
    const within = isHere
      ? element('ul', ...sources.map(inWords))
      : element('p', 'The list did not come. Close it and open it to ask again.');
    place.replaceChildren(within);
  });
}

/** The credit comes first, because that is what is owed. */
function inWords({ title, by, link, licence, credit }: Source): HTMLElement {
  const name = element(link === undefined ? 'span' : 'a', title);
  if (link !== undefined) name.setAttribute('href', link);
  const maker = by === undefined ? '' : `, by ${by}`;
  return element('li', credit, element('small', name, `${maker}. ${licence}.`));
}

function element(name: string, ...within: readonly (string | Node)[]): HTMLElement {
  const made = document.createElement(name);
  made.append(...within);
  return made;
}
