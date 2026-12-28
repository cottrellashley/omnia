import type { Id } from '../../contract/names.ts';
import type { LayerOutside, MapOutside, Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { MapOnGlobe } from '../../contract/parts.ts';
import type { Block, MapInBlock } from '../block.ts';
import { finestLevel } from '../map/sheets.ts';
import { reachOf } from './sizes.ts';

/** What a parent holds of a thing, made out of the recipes of that thing. `inside` is the page with all that lies in it. */
export function outsideOf(block: Block, id: Id, inside: PageName | undefined): Outside {
  const { names, life, parent, place, frame, material, becomes, rank } = block.thing(id);
  const [ball, orbit, cameFrom] = [block.ball(id), block.orbit(id), block.origins(id)];
  const reach = ball ? 0 : reachOf(block, id);
  return {
    id,
    names,
    life,
    ...(parent !== undefined && { parent }),
    ...(place && { place }),
    frame,
    ...(material !== undefined && { material }),
    ...(becomes !== undefined && { becomes }),
    rank,
    ...(cameFrom && { cameFrom }),
    ...(ball && { body: { ...lifeAndLook(ball), phases: ball.phases } }),
    ...(reach > 0 && { reach }),
    ...(orbit && { track: orbit }),
    maps: block.maps(id).map((map) => mapOutside(block, map)),
    ...(inside !== undefined && { inside }),
  };
}

function mapOutside(block: Block, map: MapInBlock): MapOutside {
  const { name, detail, plates, layers } = map;
  return {
    name,
    detail,
    ...lifeAndLook(map),
    plates,
    finest: finestLevel(block, map),
    layers: layers.map((layer): LayerOutside => {
      const { name, look, shown, material, change, carriers } = layer;
      return { name, look, shown, ...(material !== undefined && { material }), change, carriers };
    }),
  };
}

/** Both are left out where the recipe leaves them out. */
function lifeAndLook({ life, fastLook }: Pick<MapOnGlobe, 'life' | 'fastLook'>) {
  return { ...(life && { life }), ...(fastLook !== undefined && { fastLook }) };
}
