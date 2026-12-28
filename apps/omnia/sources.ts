import type { Source } from '../../contract/evidence.ts';

/* Where the pictures of a world come from. Most of those who have made a map ask to be named wherever it is shown. */

/**
 * Lists the sources of a world as soon as somebody opens the list. The build lays them beside the pages of the world.
 * What comes back names on the picture itself those who ask for that, and is called with each picture that stands.
 */
export function listSources(list: HTMLDetailsElement, corner: HTMLElement, release: string): () => void {
  const place = element('div');
  list.append(place);
  let isListed = false;
  let isNamed = false;
  let asked: Promise<readonly Source[] | undefined> | undefined;
  const sources = async () => {
    asked ??= sourcesOf(release);
    const found = await asked;
    // What did not come is asked for again the next time.
    if (!found) asked = undefined;
    return found;
  };
  list.addEventListener('toggle', async () => {
    if (isListed || !list.open) return;
    const found = await sources();
    isListed = found !== undefined;
    const within = found
      ? element('ul', ...found.map(inWords))
      : element('p', 'The list did not come. Close it and open it to ask again.');
    place.replaceChildren(within);
  });
  return async () => {
    if (isNamed) return;
    isNamed = true;
    const found = await sources();
    isNamed = found !== undefined;
    const names = new Set(found?.flatMap(({ onPicture }) => (onPicture === undefined ? [] : [onPicture])));
    if (names.size === 0) return;
    const all = element('button', 'All sources');
    all.addEventListener('click', () => unfold(list));
    corner.replaceChildren(`${[...names].join('. ')}. `, all);
    corner.hidden = false;
  };
}

/** Opens a list with all that it lies in, and brings it into sight. */
function unfold(list: HTMLDetailsElement): void {
  for (let around: Element | null = list; around; around = around.parentElement) {
    if (around instanceof HTMLDetailsElement) around.open = true;
  }
  list.scrollIntoView();
}

/** The sources as the build wrote them, or nothing where they did not come. */
async function sourcesOf(release: string): Promise<readonly Source[] | undefined> {
  const answer = await fetch(new URL('sources.json', release)).catch(() => undefined);
  return answer?.ok ? answer.json() : undefined;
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
