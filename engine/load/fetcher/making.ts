import { type Made, madeFrom } from '../../../contract/made.ts';
import type { Content } from '../../../contract/page-file.ts';
import { type HeightsHeader, type PageName, VERSION } from '../../../contract/pages.ts';
import type { ExactDate } from '../../../contract/time/dates.ts';
import type { GroundToMake } from '../../../kit/templates/typical/lie.ts';
import { heightsMade, staysMade } from '../../../kit/templates/typical/page.ts';
import { PageFailed } from './source.ts';

/*
 * Pages that are made here and not fetched (`contract/made.ts`): the ground of a place that nobody has described. It takes
 * some hundredths of a second for each, so it is done where no picture waits for it.
 */

/** Brings a page of content that others are made from, taken apart. */
export type Bring = (page: PageName) => Promise<Content>;

/** The rules of each body that were read here. A session looks at a few bodies, and a page of rules is small. */
const RULES = new Map<PageName, Promise<Rules>>();

type Rules = Extract<Content, { readonly typical: unknown }>;

/** Makes the page of a name. */
export async function made(name: PageName, bring: Bring): Promise<Content> {
  const from = madeFrom(name);
  const { header, typical } = await rulesOf(from.rules, bring);
  const ground: GroundToMake = { rules: typical, radius: header.radius, sharesAt: () => ONE_KIND };
  return from.holds === 'heights' ? heightsPage(ground, from) : staysPage(ground, from, header.since);
}

const ONE_KIND = [1];

function heightsPage(ground: GroundToMake, { of, tile }: Made): Content {
  const { step, lowest, numbers } = heightsMade(ground, tile);
  const header: HeightsHeader = {
    contract: VERSION,
    holds: 'heights',
    of,
    part: 'typical ground',
    tile,
    step,
    lowest,
  };
  return { header, numbers };
}

function staysPage(ground: GroundToMake, { of, plate, tile }: Made, from: ExactDate): Content {
  return staysMade(ground, { of, plate, tile, from });
}

function rulesOf(page: PageName, bring: Bring): Promise<Rules> {
  const known = RULES.get(page);
  if (known) return known;
  const coming = bring(page).then((content): Rules => {
    if ('typical' in content) return content;
    throw new PageFailed(
      'wrong',
      `The page ${page} should hold rules for a ground, and it holds something else.`,
    );
  });
  RULES.set(page, coming);
  // One that did not come is asked for again, and a page that was to be made from it fails for now.
  coming.catch(() => RULES.delete(page));
  return coming;
}
