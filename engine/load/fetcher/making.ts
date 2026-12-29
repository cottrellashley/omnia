import { type HereToMake, madeFrom, type Sheet } from '../../../contract/made.ts';
import type { Content } from '../../../contract/page-file.ts';
import { type PageName, VERSION } from '../../../contract/pages.ts';
import { type Here, hereMade, type ToSayWhatIsHere } from '../../../kit/templates/typical/here.ts';
import { heightsMade, staysMade } from '../../../kit/templates/typical/page.ts';
import type { PagesOfMaps } from '../../../kit/templates/typical/surfaces.ts';
import type { GroundToMake as Ground } from '../../../kit/templates/typical/there.ts';
import type { TownsHere } from '../../../kit/templates/typical/town/near.ts';
import { PageFailed } from './source.ts';

/*
 * Pages that are made here and not fetched (`contract/made.ts`): the ground of a place that nobody has described, and what
 * is there. It takes some hundredths of a second for each, so it is done where no picture waits for it.
 */

/** Brings a page of content that others are made from, taken apart. */
export type Bring = (page: PageName) => Promise<Content>;

/** Gets all that the page of a name is made from. What comes of it then makes that page, and that takes a while. */
export async function toMake(name: PageName, bring: Bring): Promise<() => Content> {
  const from = madeFrom(name);
  const { header, typical: rules } = await opened(from.rules, 'typical', bring);
  const { radius, since, zero: yearZero } = header;
  if (from.holds === 'here') return toSay(from, { rules, radius, yearZero }, bring);
  const { holds, of, plate, tile } = from;
  const here: Here = JSON.parse(from.here);
  const towns: TownsHere | undefined = from.towns === undefined ? undefined : JSON.parse(from.towns);
  const ground: Ground = {
    rules,
    radius,
    here,
    towns,
    ...(from.land !== undefined && { land: { here: JSON.parse(from.land), yearZero } }),
    pages: await mapsOf(here.sheets ?? [], bring),
  };
  if (holds !== 'heights') return () => staysMade(ground, { holds, of, plate, tile, from: since });
  return () => {
    const { step, lowest, numbers } = heightsMade(ground, tile);
    return {
      header: { contract: VERSION, holds, of, part: 'typical ground', tile, step, lowest },
      numbers,
    };
  };
}

/** The same for a page that says what is there. */
async function toSay(
  from: HereToMake,
  by: Pick<ToSayWhatIsHere, 'rules' | 'radius' | 'yearZero'>,
  bring: Bring,
): Promise<() => Content> {
  const { of, tile, climate, known, sheets } = from;
  const [warm, ground, pages] = await Promise.all([
    climate === undefined ? undefined : opened(climate, 'climate', bring),
    known === undefined ? undefined : opened(known, 'known', bring),
    mapsOf(sheets, bring),
  ]);
  return () => ({
    header: { contract: VERSION, holds: 'here', of, tile },
    here: hereMade(from, { ...by, climate: warm?.climate, known: ground?.known, pages }),
  });
}

/** The pages of the maps that some sheets show, for whoever asks what lies at a place. */
async function mapsOf(sheets: readonly Sheet[], bring: Bring): Promise<PagesOfMaps> {
  const grids = new Map<PageName, Uint8Array>();
  const pictures = new Map<PageName, ReturnType<PagesOfMaps['pictureOf']>>();
  await Promise.all(
    sheets.flatMap((sheet) => {
      if ('picture' in sheet) {
        return sheet.picture.flatMap(({ page, before }) => {
          return [page, ...(before ? [before.page] : [])].map(async (one) => {
            pictures.set(one, (await opened(one, 'picture', bring)).picture);
          });
        });
      }
      const pages = sheet.tiles.flatMap(({ now, next }) => [now, next ?? 'nothing']);
      return pages.map(async (page) => {
        if (page !== 'whole' && page !== 'nothing') grids.set(page, (await opened(page, 'grid', bring)).grid);
      });
    }),
  );
  return {
    gridOf: (page) => grids.get(page) as Uint8Array,
    pictureOf: (page) => pictures.get(page) as ReturnType<PagesOfMaps['pictureOf']>,
  };
}

/** So many pages are kept taken apart. All the ground of a picture is made from a few, and each of them serves many tiles. */
const KEPT = 24;

/** Those that were wanted last, in that order. */
const OPENED = new Map<PageName, Promise<Content>>();

/** A page that holds what it should, taken apart. */
async function opened<Holds extends string>(
  page: PageName,
  holds: Holds,
  bring: Bring,
): Promise<Extract<Content, { readonly [holds in Holds]: unknown }>> {
  const content = await openedOnce(page, bring);
  if (holds in content) return content as Extract<Content, { readonly [holds in Holds]: unknown }>;
  throw new PageFailed('wrong', `The page ${page} should hold "${holds}", and it holds something else.`);
}

async function openedOnce(page: PageName, bring: Bring): Promise<Content> {
  const known = OPENED.get(page);
  if (known) {
    keep(page, known);
    try {
      return await known;
    } catch {
      // Whoever asked for it before may have been called back, so it is asked for again.
    }
  }
  const coming = bring(page);
  keep(page, coming);
  coming.catch(() => {
    if (OPENED.get(page) === coming) OPENED.delete(page);
  });
  return coming;
}

function keep(page: PageName, content: Promise<Content>): void {
  OPENED.delete(page);
  OPENED.set(page, content);
  for (const longestAgo of OPENED.keys()) {
    if (OPENED.size <= KEPT) return;
    OPENED.delete(longestAgo);
  }
}
