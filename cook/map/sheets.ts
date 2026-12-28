import { hasGround, largestGround } from '../../contract/fit/ground.ts';
import type { TileHeader } from '../../contract/pages.ts';
import type { Body, MapLayer, MapOnGlobe } from '../../contract/parts.ts';
import { type Carrier, NO_PLATE } from '../../contract/places.ts';
import type { Release } from '../../contract/release.ts';
import type { Thing } from '../../contract/things.ts';
import { levelFor } from '../../contract/tiles.ts';
import { compareDates, type Stretch } from '../../contract/time/dates.ts';
import { type Block, ballUnder, type LayerInBlock } from '../block.ts';
import { calledLayer, calledPart, calledRelease, calledThing, fieldsIn, ofStretch } from '../pieces.ts';
import { stretchOf } from './keys.ts';

/** A map with all that settles how it is cut into tiles. */
export interface MapToCut {
  readonly map: MapOnGlobe;
  /** When it is there. */
  readonly lasts: Stretch;
  /** Whether it ended before the present, which is where most people look first. */
  readonly isOver: boolean;
  /** The finest level of its tiles. */
  readonly finest: number;
  /** From the lowest layer to the highest. */
  readonly sheets: readonly Sheet[];
}

/** What is drawn on tiles of its own: all that one plate carries in a layer, or all in it that none does. */
export interface Sheet {
  readonly layer: Omit<LayerInBlock, 'carriers'>;
  readonly carrier: Carrier;
}

/** How a page tells which sheet it is cut from: it names the plate, or leaves that out where none carries it. */
export function plateOf({ carrier }: Sheet): Pick<TileHeader, 'plate'> {
  return carrier === NO_PLATE ? {} : { plate: carrier };
}

/** Every map on a globe of the block, in the order of what they are of. */
export function mapsToCut(block: Block): MapToCut[] {
  const { present } = block.release;
  return block.things.flatMap((id) => {
    return block.maps(id).map((map): MapToCut => {
      const lasts = stretchOf(map.life ?? block.thing(id).life, present);
      return {
        map,
        lasts,
        isOver: compareDates(lasts.to, present) <= 0,
        finest: finestLevel(block, map),
        sheets: map.layers.flatMap((layer) => layer.carriers.map((carrier): Sheet => ({ layer, carrier }))),
      };
    });
  });
}

/** The coarsest level that shows the smallest thing in a map, on the ground that it lies on, when that is largest. */
export function finestLevel(block: Block, { of, detail }: MapOnGlobe): number {
  const { phases } = ballUnder(block, of) ?? { phases: [] };
  if (hasGround(phases)) return levelFor(largestGround(phases), detail);
  throw new Error(`"${of}" has a map and no ground. The check of the recipes refuses that.`);
}

/**
 * The pieces of recipes that settle what a layer shows, on which tiles and when: from one of its keys up to the next, or
 * at all its dates. A map can have very many keys, so its tiles are told apart by the keys that they show.
 */
export function restsOf(block: Block, map: MapOnGlobe, layer: MapLayer, given?: number): string[] {
  const ball = ballUnder(block, map.of);
  const keys = given === undefined ? [...layer.keys.keys()] : [given];
  return [
    ...(given === undefined ? fieldsIn<MapLayer>(calledLayer(map, layer), 'keys') : []),
    ...fieldsIn<Release>(calledRelease(), 'present'),
    ...fieldsIn<Thing>(calledThing(map.of), 'life'),
    ...(ball ? fieldsIn<Body>(calledPart(ball), 'phases') : []),
    ...fieldsIn<MapOnGlobe>(calledPart(map), 'life', 'detail'),
    ...keys.flatMap((at) => ofStretch(map, layer, at)),
  ];
}
