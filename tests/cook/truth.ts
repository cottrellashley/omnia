import type { MapLayer, MapOnGlobe, MapShape } from '../../contract/parts.ts';
import { NO_PLATE } from '../../contract/places.ts';
import type { Direction } from '../../contract/tiles.ts';
import type { ExactDate, Stretch } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { angleTo, cornersOf, isInside } from '../oracles/distances.ts';
import { outlinesAt } from '../oracles/layers.ts';

/* What a recipe says that a map shows, found in the plainest way and without the cook. */

/** A map with all that one plate carries in one of its layers, or with all in it that none does. */
export interface Sheet {
  readonly map: MapOnGlobe;
  readonly layer: MapLayer;
  readonly plate?: string;
  readonly lasts: Stretch;
}

/** Every sheet in every layer of every map of a world. */
export function sheetsIn({ parts, things, release }: World): Sheet[] {
  return parts.flatMap((part) => {
    if (part.kind !== 'map on a globe') return [];
    const life = part.life ?? things.find(({ id }) => id === part.of)?.life;
    if (!life) throw new Error(`Nothing tells when "${part.of}" is there.`);
    // What has not ended is there in the present instant still.
    const to = life.end?.date ?? { ...release.present, nanoseconds: release.present.nanoseconds + 1 };
    const sheet = { map: part, lasts: { from: life.start.date, to } };
    return part.layers.flatMap((layer) => {
      const plates = new Set(layer.keys.flatMap(({ shapes }) => shapes.map(plateUnder)));
      return [...plates].map((plate): Sheet => ({ ...sheet, layer, ...(plate !== undefined && { plate }) }));
    });
  });
}

/** The plate that carries an outline. A recipe can say in a word that none does, or say nothing of it. */
function plateUnder({ plate }: MapShape): string | undefined {
  return plate === NO_PLATE ? undefined : plate;
}

/** The outlines of a sheet at a date, as they lie when their plate has turned by 0. */
export function shapesOn({ layer, plate, lasts }: Sheet, date: ExactDate): readonly MapShape[] {
  return outlinesAt(layer, lasts.from, date).filter((shape) => plateUnder(shape) === plate);
}

/** The same outlines, each as the directions of its corners. */
export function cornersOn(sheet: Sheet, date: ExactDate): Direction[][] {
  return shapesOn(sheet, date).map(({ outline }) => cornersOf(outline));
}

/** How far a place is from the nearest of some outlines, as an angle. It is more than 0 inside, and less outside. */
export function angleFrom(outlines: readonly Direction[][], place: Direction): number {
  const nearest = Math.min(Number.POSITIVE_INFINITY, ...outlines.map((ring) => angleTo(ring, place)));
  return outlines.some((ring) => isInside(ring, place)) ? nearest : -nearest;
}
