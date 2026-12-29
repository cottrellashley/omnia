import type { Circle, LayerOutside, MapOutside, Outside } from '../../contract/outside.ts';
import { PICTURE } from '../../contract/pictures.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { addSpan, compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { shareGone } from '../../contract/time/notches.ts';
import type { View } from '../../contract/view.ts';
import type { AxesSeen, LayerSeen } from '../plan/plan.ts';
import { carriedBy } from './over.ts';
import { type Axes, eachTurned, outOf, plain } from './vectors.ts';

/* The layers on the ground of a body, as a view shows them. */

/** A body and the axes of its ground, as the eye sees them. */
export interface GroundTurned {
  readonly outside: Outside;
  readonly axes: AxesSeen;
}

/** A layer that a view shows. Where plates carry what lies in it, each of them counts as a layer of its own. */
export interface LayerShown {
  readonly map: MapOutside;
  readonly layer: LayerOutside;
  readonly plate?: string;
  /** The state that its material is in at the date. Without one, it is in the first one of its record. */
  readonly state?: string;
  /** All that lies in it keeps within this circle. */
  readonly circle?: Circle;
  /** The axes that its pieces are cut along. Those of a plate are turned with it. */
  readonly axes: AxesSeen;
  /** Whether the picture of the ground lies over it. */
  readonly isBeneath?: true;
}

/** The maps on a ball that a view shows any layer of, each with those layers from the lowest up. */
export function mapsShown(
  outside: Outside,
  { date, layers }: Pick<View, 'date' | 'layers'>,
): readonly { readonly map: MapOutside; readonly shown: readonly LayerOutside[] }[] {
  return outside.maps.flatMap((map) => {
    if (!isThere(date, map.life ?? outside.life)) return [];
    const shown = map.layers.filter(({ name, shown }) => shown === 'always' || layers.includes(name));
    return shown.length > 0 ? [{ map, shown }] : [];
  });
}

/** Whether a view shows any layer on a ball that the picture of its ground does not lie over. */
export function isAnyOpen(outside: Outside, view: View): boolean {
  const pictured = pictureOn(outside, view.date);
  return mapsShown(outside, view).some(({ map }) => !pictured || !beganBefore(map, pictured, outside));
}

/** The layers that a view shows on a ball, from the lowest up. Those that the picture of the ground lies over come first. */
export function layersShown(
  { outside, axes }: GroundTurned,
  view: Pick<View, 'date' | 'layers'>,
): readonly LayerShown[] {
  const { date } = view;
  // All that lies on one plate shares its axes, and so the search for its tiles.
  const turned = new Map<string, AxesSeen>([[NO_PLATE, axes]]);
  const axesOf = (plate: string) => {
    const seen = turned.get(plate) ?? axesOfPlate(plate, outside, axes, date);
    turned.set(plate, seen);
    return seen;
  };
  const pictured = pictureOn(outside, date);
  const shown = mapsShown(outside, view).flatMap(({ map, shown }) => {
    const isBeneath = pictured !== undefined && beganBefore(map, pictured, outside);
    return shown.flatMap((layer) => {
      const state = stateAt(layer, date);
      return layer.carriers.map(({ plate, circle }): LayerShown => {
        const own = {
          ...(plate !== NO_PLATE && { plate }),
          ...(state !== undefined && { state }),
          ...(circle && { circle }),
          ...(isBeneath && { isBeneath }),
        };
        return { map, layer, ...own, axes: axesOf(plate) };
      });
    });
  });
  return [...shown.filter(({ isBeneath }) => isBeneath), ...shown.filter(({ isBeneath }) => !isBeneath)];
}

/** The map of a body whose picture of the ground shows at a date. Of several, it is the one that began last. */
export function pictureOn(outside: Outside, date: ExactDate): MapOutside | undefined {
  const there = outside.maps.filter(({ picture, life = outside.life }) => picture && isThere(date, life));
  return there.reduce<MapOutside | undefined>((last, map) => {
    return last && beganBefore(map, last, outside) ? last : map;
  }, undefined);
}

/** Whether one map of a globe began before another one. A picture hides what lies on the maps that did. */
function beganBefore(one: MapOutside, other: MapOutside, { life }: Outside): boolean {
  const [begins, later] = [one, other].map((map) => (map.life ?? life).start.date) as [ExactDate, ExactDate];
  return compareDates(begins, later) < 0;
}

/**
 * That picture as if it were a layer. Until its tiles are here the coarse picture of the body shows, and what lies under it
 * where the parent holds none.
 */
export function pictureShown(
  { outside, axes }: GroundTurned,
  { date }: Pick<View, 'date'>,
): LayerShown | undefined {
  const map = pictureOn(outside, date);
  if (!map?.picture) return undefined;
  const { finest, goesOver } = map.picture;
  const layer: LayerOutside = {
    name: PICTURE,
    look: PICTURE,
    shown: 'always',
    change: goesOver ? 'grows' : 'jumps',
    carriers: [{ plate: NO_PLATE }],
  };
  return { map: { ...map, finest }, layer, axes };
}

/** How much of such a picture has come in by a date, from 0 to 1. */
export function comeIn({ map }: Pick<LayerShown, 'map'>, { life }: Outside, date: ExactDate): number {
  const takes = map.picture?.takes;
  if (!takes) return 1;
  const { date: start } = (map.life ?? life).start;
  return shareGone(start, addSpan(start, takes), date);
}

/** Whether something that a view shows is such a picture. */
export function isPicture({ layer }: LayerShown): boolean {
  return layer.name === PICTURE;
}

/**
 * All that a view shows on a ball and that is cut into tiles, from the lowest up. Until the crossing into the ball begins,
 * that is its picture alone, and its layers are coarse looks.
 */
export function sheetsShown(
  ball: GroundTurned & { readonly gone: number },
  view: View,
): readonly LayerShown[] {
  const picture = pictureShown(ball, view);
  return [...(picture ? [picture] : []), ...(ball.gone > 0 ? layersShown(ball, view) : [])];
}

/** The state that the material of a layer is in at a date. */
function stateAt({ states = [] }: LayerOutside, date: ExactDate): string | undefined {
  return states.findLast(({ from }) => !from || compareDates(from, date) <= 0)?.state;
}

/** The axes of a ground, turned with a plate since what lies on it was drawn. */
export function axesOfPlate(plate: string, outside: Outside, axes: AxesSeen, date: ExactDate): AxesSeen {
  const carried = carriedBy(plate, outside, date);
  return carried ? seenAxes(eachTurned(axes, outOf(axes, carried.pole), carried.degrees)) : axes;
}

/** Three axes as a plan holds them. */
export function seenAxes([x, y, z]: Axes): AxesSeen {
  return [plain(x), plain(y), plain(z)];
}

/** What a plan says of a layer, however it is cut. */
export function layerSeen({ map, layer, plate, state, axes, isBeneath }: LayerShown): LayerSeen {
  const { name, look, material } = layer;
  return {
    map: map.name,
    layer: name,
    ...(plate !== undefined && { plate }),
    look,
    ...(material !== undefined && { material }),
    ...(state !== undefined && { state }),
    axes,
    ...(isBeneath && { isBeneath }),
  };
}
