import { asPlanes } from '../../contract/catalogue-page.ts';
import type { Catalogue, ListedLight } from '../../contract/catalogues.ts';
import { withCommas } from '../../contract/checked.ts';
import type { CatalogueOutside } from '../../contract/outside.ts';
import { VERSION } from '../../contract/pages.ts';
import { lengthOf } from '../../contract/places.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { contentPage, type PageFile } from '../page.ts';
import { inKiB } from '../words.ts';

const { atMostKiB: MOST_KIB, atMostLights: MOST_LIGHTS } = limits.line.catalogue;

/** What the outside of a thing says of its catalogue, but for the page that holds the lights. */
export function catalogueOutside(catalogue: Catalogue): Omit<CatalogueOutside, 'page'> {
  const { kind: _, of: __, evidence: ___, account: ____, lights, ...rest } = catalogue;
  return {
    ...rest,
    count: lights.length,
    radius: furthestOf(catalogue),
    watts: Math.max(...lights.map(wattsOf)),
    least: Math.min(...lights.map((light) => wattsOf(light) / (4 * Math.PI * farOf(light) ** 2))),
  };
}

/** How far from the middle the furthest light of a catalogue stood, in metres. */
export function furthestOf({ lights }: Catalogue): number {
  return Math.max(...lights.map(farOf));
}

function farOf([x, y, z]: ListedLight): number {
  return lengthOf([x, y, z]);
}

function wattsOf([, , , , , , watts]: ListedLight): number {
  return watts;
}

/** The page with the lights of a catalogue. */
export function pageOfCatalogue(catalogue: Catalogue): Promise<PageFile> {
  const { of, lights } = catalogue;
  const planes = asPlanes(lights, catalogueOutside(catalogue));
  return contentPage({ contract: VERSION, holds: 'catalogue', of, entries: lights.length }, [], [planes]);
}

/** What is wrong with a catalogue that is too long, or whose page is too large. The picture has room for no more. */
export function catalogueTooLarge({ of, lights }: Catalogue, { file }: PageFile): string | undefined {
  const isLong = lights.length > MOST_LIGHTS;
  if (!isLong && file.length <= MOST_KIB * 1024) return undefined;
  const taken = isLong
    ? `has ${withCommas(lights.length)} lights, and a picture has room for ${withCommas(MOST_LIGHTS)}`
    : `takes ${inKiB(file.length)}, and one page may take no more than ${MOST_KIB} KiB`;
  return `The catalogue of "${of}" ${taken}. Leave out its faintest lights. A swarm can show such ones by a rule.`;
}
