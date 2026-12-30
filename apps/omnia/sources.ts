import type { Rules, Source } from '../../contract/evidence.ts';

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
      ? element('ul', ...found.map((source) => inWords(source, found)))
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
function inWords(
  { id, title, by, link, licence, credit, rules }: Source,
  all: readonly Source[],
): HTMLElement {
  const name = element(link === undefined ? 'span' : 'a', title);
  if (link !== undefined) name.setAttribute('href', link);
  const maker = by === undefined ? '' : `, by ${by}`;
  const ruled = rules ? ` ${rulesInWords(rules, all)}` : '';
  const line = element('li', credit, element('small', name, `${maker}. ${licence}.${ruled}`));
  if (id === 'block:cosmos/terrain-tiles') {
    const tiles = element('a', 'Terrain Tiles on AWS Open Data');
    tiles.setAttribute('href', 'https://registry.opendata.aws/terrain-tiles/');
    const source = (title: string, url: string) => {
      const anchor = element('a', title);
      anchor.setAttribute('href', url);
      return anchor;
    };
    line.append(
      element(
        'small',
        'Global relief and ocean depths are averaged from ',
        source('NOAA NCEI ETOPO 2022', 'https://doi.org/10.25921/fd45-gt74'),
        ' (CC0). Regional heights on moving continents use ',
        source('Scotese & Wright’s PaleoDEMs (2018)', 'https://zenodo.org/records/5460860'),
        ' and ',
        source('Kocsis & Scotese’s PaleoCoastlines (2023)', 'https://zenodo.org/records/7994000'),
        ', both ',
        source('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'),
        '. Omnia reprojects, filters and averages these models at five-million-year intervals back to 540 million years ago. Fine terrain in the past is illustrative.',
      ),
      element(
        'small',
        'As you zoom in, the browser requests modern elevation tiles for the surrounding area from ',
        tiles,
        '. ArcticDEM was funded by NSF awards 1043681, 1559691 and 1542736. ',
        'Geoscience Australia © 2017. Austria uses Digitales Geländemodell Österreich. ',
        'Mexico uses INEGI Continental Relief 2016. New Zealand © Crown 2011, LINZ and the New Zealand Government, all rights reserved. ',
        'UK © Environment Agency copyright and database right 2015, all rights reserved.',
      ),
    );
  }
  return line;
}

/** What rules worked something out, and what they worked with, by its title. */
export function rulesInWords({ name, version, from }: Rules, all: readonly Source[]): string {
  const titles = from.map((id) => all.find((source) => source.id === id)?.title ?? id);
  return `Nobody saw this. Rules worked it out, "${name}", version ${version}. They worked with ${titles.join('; ')}.`;
}

function element(name: string, ...within: readonly (string | Node)[]): HTMLElement {
  const made = document.createElement(name);
  made.append(...within);
  return made;
}
