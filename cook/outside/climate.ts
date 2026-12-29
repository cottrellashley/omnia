import { asPage, onGrid } from '../../contract/climate-page.ts';
import type { ClimateMap } from '../../contract/climates.ts';
import type { Id } from '../../contract/names.ts';
import { VERSION } from '../../contract/pages.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { contentPage, type PageFile } from '../page.ts';
import { inKiB } from '../words.ts';

const { atMostKiB: MOST_KIB, atMostMaps: MOST_MAPS } = limits.line.climate;

/** The page with how warm and how wet a globe is, on all dates. */
export function pageOfClimate(of: Id, maps: readonly ClimateMap[]): Promise<PageFile> {
  const { list, grids } = asPage(onGrid({ maps }));
  return contentPage({ contract: VERSION, holds: 'climate', of, entries: list.length }, list, [grids]);
}

/** What is wrong with the climate of a globe where its page is too large, or where it has more maps than a chip holds. */
export function climateTooLarge(of: Id, maps: readonly ClimateMap[], { file }: PageFile): string | undefined {
  const advice = 'Leave out the maps that differ least from those before and after them.';
  if (maps.length > MOST_MAPS) {
    return `The climate of "${of}" has ${maps.length} maps, and a chip has room for ${MOST_MAPS}. ${advice}`;
  }
  if (file.length <= MOST_KIB * 1024) return undefined;
  return `The climate of "${of}" takes ${inKiB(file.length)}, and its page may take no more than ${MOST_KIB} KiB. ${advice}`;
}
