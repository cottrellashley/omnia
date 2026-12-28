import { tangent } from '../../contract/angles.ts';
import { type Building, type RoofStyle, USUAL_PITCH } from '../../contract/buildings.ts';
import type { Cloud } from '../../contract/clouds.ts';
import type { Ground } from '../../contract/ground.ts';
import type { LivesOutside } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { OutlinesLink } from '../../contract/outlines.ts';
import type {
  CarrierOutside,
  GroundOutside,
  LayerOutside,
  MapOutside,
  Outside,
  StateFrom,
} from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { MapLayer, MapOnGlobe } from '../../contract/parts.ts';
import type { Carrier } from '../../contract/places.ts';
import type { Swarm } from '../../contract/swarms.ts';
import type { Block, MapInBlock } from '../block.ts';
import { circleRound } from '../globe/circle.ts';
import { carriedBy } from '../map/keys.ts';
import { finestLevel } from '../map/sheets.ts';
import { reachOf } from './sizes.ts';

/** What a parent holds of a thing, made out of the recipes of that thing. The pages that it is to name come after. */
export function outsideOf(block: Block, id: Id): Outside {
  const { names, life, parent, place, frame, material, state, becomes, rank } = block.thing(id);
  const [ball, orbit, cameFrom] = [block.ball(id), block.orbit(id), block.origins(id)];
  const ground = block.ground(id);
  const reach = ball ? 0 : reachOf(block, id);
  const [swarms, clouds] = [block.swarms(id).map(withoutSources), block.clouds(id).map(withoutSources)];
  return {
    id,
    names,
    life,
    ...(parent !== undefined && { parent }),
    ...(place && { place }),
    frame,
    ...(material !== undefined && { material }),
    ...(state !== undefined && { state }),
    ...(becomes !== undefined && { becomes }),
    rank,
    ...(cameFrom && { cameFrom }),
    ...(ball && { body: { ...lifeAndLook(ball), phases: ball.phases } }),
    ...(reach > 0 && { reach }),
    ...(orbit && { track: orbit }),
    maps: block.maps(id).map((map) => mapOutside(block, map)),
    ...(swarms.length > 0 && { swarms }),
    ...(clouds.length > 0 && { clouds }),
    ...(ground && { ground: groundOutside(block, ground) }),
  };
}

/** A swarm or a cloud as an outside holds it: all that it follows from, and not where anybody has it from. */
function withoutSources<Part extends Swarm | Cloud>(part: Part) {
  const { kind: _, of: __, evidence: ___, account: ____, ...rest } = part;
  return rest;
}

function groundOutside(block: Block, ground: Ground): GroundOutside {
  const { name, across, heading, heights, styles, buildings } = ground;
  const { place } = block.thing(ground.of);
  const flat = (place && 'ground' in place && place.height) || 0;
  const highestGround = heights ? Math.max(...heights.rows.map((row) => Math.max(...row))) : flat;
  const roofs = new Map(styles.map(({ name, roof }) => [name, roof]));
  const highestTop = buildings.reduce((most, building) => {
    return Math.max(most, building.height + mostOfRoof(building, roofs.get(building.style)));
  }, 0);
  return { name, across, heading, ...lifeAndLook(ground), highest: highestGround + highestTop };
}

/** The pages that an outside names. They are made before it. */
export interface PagesNamed {
  /** The page with all that lies in the thing. */
  readonly inside?: PageName | undefined;
  /** The pages with the outlines of its maps, whole, in order of date and by the names of the maps. */
  readonly outlines: ReadonlyMap<string, readonly OutlinesLink[]>;
  /** What stands on its ground, by the plates that carry it. The pages of that are found through the directory. */
  readonly lives?: readonly LivesOutside[] | undefined;
}

/** An outside with the pages that it is to name. */
export function naming(outside: Outside, { inside, outlines, lives }: PagesNamed): Outside {
  const maps = outside.maps.map((map): MapOutside => {
    const pages = outlines.get(map.name);
    return { ...map, ...(pages !== undefined && { outlines: pages }) };
  });
  return { ...outside, maps, ...(lives && { lives }), ...(inside !== undefined && { inside }) };
}

/** The most that a roof can reach over its walls: it rises from an edge to the middle, and no way there is longer. */
function mostOfRoof({ outline, roofHeight }: Building, roof: RoofStyle | undefined): number {
  if (roofHeight !== undefined) return roofHeight;
  if (!roof || roof.shape === 'flat') return 0;
  const [easts, norths] = [outline.map(([east]) => east), outline.map(([, north]) => north)];
  const [long, wide] = [easts, norths].map((all) => Math.max(...all) - Math.min(...all)) as [number, number];
  const way = Math.sqrt(long * long + wide * wide);
  return roof.shape === 'dome' ? way / 2 : way * tangent(roof.pitch ?? USUAL_PITCH);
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
      const states = statesIn(layer);
      return {
        name,
        look,
        shown,
        ...(material !== undefined && { material }),
        ...(states.length > 0 && { states }),
        change,
        carriers: carriers.map((plate) => carrierOutside(layer, plate)),
      };
    }),
  };
}

/** The state that the material of a layer is in, each time that a key changes it. */
function statesIn({ state, keys }: MapLayer): StateFrom[] {
  const all = keys.map(({ date, state: own = state }): StateFrom => {
    return { ...(date && { from: date.date }), ...(own !== undefined && { state: own }) };
  });
  return all.filter(({ state }, at) => state !== all[at - 1]?.state);
}

function carrierOutside({ keys }: MapLayer, plate: Carrier): CarrierOutside {
  const circle = circleRound(keys.flatMap((key) => carriedBy(plate, key)));
  return { plate, ...(circle && { circle }) };
}

/** Both are left out where the recipe leaves them out. */
function lifeAndLook({ life, fastLook }: Pick<MapOnGlobe, 'life' | 'fastLook'>) {
  return { ...(life && { life }), ...(fastLook !== undefined && { fastLook }) };
}
