import type { LayerOutlines } from '../../contract/outlines.ts';
import { VERSION } from '../../contract/pages.ts';
import type { MapLayer } from '../../contract/parts.ts';
import type { Block, MapInBlock } from '../block.ts';
import { contentPage, type PageFile } from '../page.ts';

/** Whether the plates of a layer can carry the place under the eye: it moves, and every view shows it. */
function carriesPlaces({ change, shown }: MapLayer): boolean {
  return change === 'moves' && shown === 'always';
}

/** The outlines of all the layers of a map that can carry the place under the eye, from the lowest layer up. */
export function outlinesIn(block: Block, map: MapInBlock): LayerOutlines[] {
  return map.layers.filter(carriesPlaces).map(({ name, keys }) => {
    const { start } = map.life ?? block.thing(map.of).life;
    return {
      layer: name,
      keys: keys.map(({ date, shapes }) => ({ from: (date ?? start).date, shapes })),
    };
  });
}

/** The page with the outlines of a map, whole. */
export function pageOfOutlines(
  { of, name: part }: Pick<MapInBlock, 'of' | 'name'>,
  layers: readonly LayerOutlines[],
): Promise<PageFile> {
  return contentPage({ contract: VERSION, holds: 'outlines', of, part, entries: layers.length }, layers, []);
}
