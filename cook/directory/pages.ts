import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { PageLink } from '../../contract/pages.ts';
import type { MapOnGlobe } from '../../contract/parts.ts';
import type { Release } from '../../contract/release.ts';
import type { Block } from '../block.ts';
import { claimsFor } from '../cover/claims.ts';
import { type Made, madeFrom } from '../made.ts';
import type { TilePageByDate } from '../map/by-date.ts';
import { restsOf } from '../map/sheets.ts';
import type { DirectoryPage } from '../page.ts';
import { calledPart, calledRelease, fieldsIn } from '../pieces.ts';
import { namesIn, timesIn } from './indexes.ts';
import { waysDownInto } from './materials.ts';
import { thingEntry } from './things.ts';
import { addressOf } from './tiles.ts';
import type { TownsOnGlobes } from './towns.ts';

/** The outside of everything in a block, with what each was made from. */
export type Outsides = ReadonlyMap<Id, Made<Outside>>;

/** The page of every sample of matter, with what each was made from. */
export type Samples = ReadonlyMap<Id, Made<PageLink>>;

/** The name of the release stands in the address of every page of the directory, so all of them rest on it. */
const IN_EVERY_ADDRESS = fieldsIn<Release>(calledRelease(), 'name');

/** The root of a release, the pages of its things and of its materials, and the three indexes. */
export function pagesOfBlock(
  block: Block,
  outsides: Outsides,
  samples: Samples,
  towns: TownsOnGlobes,
): Made<DirectoryPage>[] {
  const { name: release, firstView } = block.release;
  const thing = (id: Id) => madeOfOutsides(block, id, outsides);
  const pageOf = (id: Id) => {
    const sample = samples.get(id);
    if (sample) return sample.value;
    throw new Error(`The sample "${id}" is not laid out yet.`);
  };
  const first = thing(firstView.chosen);
  const root = madeFrom(block, ({ release }) => ({ release: { ...release }, first: first.value }));
  const pages: Made<DirectoryPage>[] = [
    {
      value: { address: { release, holds: 'root' }, entries: [root.value] },
      from: [...root.from, ...first.from],
    },
    ...block.things.flatMap((of): Made<DirectoryPage>[] => {
      const [entry, cover] = [thing(of), madeFrom(block, (block) => claimsFor(block, of))];
      return [
        { value: { address: { release, holds: 'thing', of }, entries: [entry.value] }, from: entry.from },
        { value: { address: { release, holds: 'cover', of }, entries: cover.value }, from: cover.from },
      ];
    }),
    ...block.materials.map((part): Made<DirectoryPage> => {
      const { value: entries, from } = madeFrom(block, (block) => waysDownInto(block, part, pageOf));
      const named = entries.flatMap(({ steps }) => steps.map(({ page }) => page));
      return { value: { address: { release, holds: 'material', part }, entries }, from: [...from, ...named] };
    }),
    ...inTheirPieces(madeFrom(block, timesIn), (entry, piece) => {
      return { address: { release, holds: 'times', piece }, entries: [entry] };
    }),
    ...inTheirPieces(
      madeFrom(block, (block) => namesIn(block, towns)),
      (entry, piece) => {
        return { address: { release, holds: 'names', piece }, entries: [entry] };
      },
    ),
  ];
  return pages.map(({ value, from }) => ({ value, from: [...new Set([...IN_EVERY_ADDRESS, ...from])] }));
}

/** Each piece of an index rests on all of the index, because an entry more in one can push one out into the next. */
function inTheirPieces<Piece>(
  { value, from }: Made<readonly Piece[]>,
  pageOf: (entry: Piece, piece: number) => DirectoryPage,
): Made<DirectoryPage>[] {
  return value.map((entry, piece) => ({ value: pageOf(entry, piece), from }));
}

function madeOfOutsides(block: Block, id: Id, outsides: Outsides) {
  const used = new Set<string>();
  const { value, from } = madeFrom(block, (block) => {
    return thingEntry(block, id, (id) => {
      const outside = outsides.get(id);
      if (!outside) throw new Error(`The outside of "${id}" is not made yet.`);
      for (const source of outside.from) used.add(source);
      return outside.value;
    });
  });
  return { value, from: [...new Set([...from, ...used])] };
}

/** A page for the tiles of a map in one tile. */
export function pageOfTiles(block: Block, map: MapOnGlobe, page: TilePageByDate): DirectoryPage {
  return { address: { release: block.release.name, ...addressOf(map, page) }, entries: page.entries };
}

/** What the pages of the directory for the tiles of a map rest on: which layers it has, and all that settles each. */
export function sourcesOfTiles(block: Block, map: MapOnGlobe): string[] {
  const layers = map.layers.flatMap((layer) => restsOf(block, map, layer));
  return [...IN_EVERY_ADDRESS, ...fieldsIn<MapOnGlobe>(calledPart(map), 'layers'), ...new Set(layers)];
}
