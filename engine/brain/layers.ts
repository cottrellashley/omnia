import type { Child, LayerOutside, MapOutside, Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { FACES } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View } from '../../contract/view.ts';
import type { AxesSeen, LayerSeen, LookSeen, Shown } from '../plan/plan.ts';
import { NOTHING, shownAt } from './cuts.ts';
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
  /** The axes that its pieces are cut along. Those of a plate are turned with it. */
  readonly axes: AxesSeen;
}

/** The layers that a view shows on a ball, from the lowest up. */
export function layersShown({ outside, axes }: GroundTurned, { date, layers }: View): readonly LayerShown[] {
  const maps = outside.maps.filter((map) => isThere(date, map.life ?? outside.life));
  // All that lies on one plate shares its axes, and so the search for its tiles.
  const turned = new Map<string, AxesSeen>([[NO_PLATE, axes]]);
  const axesOf = (plate: string) => {
    const seen = turned.get(plate) ?? axesOfPlate(plate, outside, axes, date);
    turned.set(plate, seen);
    return seen;
  };
  return maps.flatMap((map) => {
    const shown = map.layers.filter(({ name, shown }) => shown === 'always' || layers.includes(name));
    return shown.flatMap((layer) => {
      return layer.carriers.map(({ plate }): LayerShown => {
        return { map, layer, ...(plate !== NO_PLATE && { plate }), axes: axesOf(plate) };
      });
    });
  });
}

/** The axes of a ground, turned with a plate since what lies on it was drawn. */
function axesOfPlate(plate: string, outside: Outside, axes: AxesSeen, date: ExactDate): AxesSeen {
  const carried = carriedBy(plate, outside, date);
  return carried ? seenAxes(eachTurned(axes, outOf(axes, carried.pole), carried.degrees)) : axes;
}

/** Three axes as a plan holds them. */
export function seenAxes([x, y, z]: Axes): AxesSeen {
  return [plain(x), plain(y), plain(z)];
}

/** What a plan says of a layer, however it is cut. */
export function layerSeen({ map, layer, plate, axes }: LayerShown): LayerSeen {
  const { name, look, material } = layer;
  return {
    map: map.name,
    layer: name,
    ...(plate !== undefined && { plate }),
    look,
    ...(material !== undefined && { material }),
    axes,
  };
}

/** The coarse looks of the layers on a ball, out of the page that holds it for its parent. */
export function looksOn(
  { looks }: Child,
  page: PageName,
  layers: readonly LayerShown[],
  date: ExactDate,
): readonly LookSeen[] {
  return layers.flatMap((shown): LookSeen[] => {
    const { map, layer, plate } = shown;
    const faces = Array.from(FACES.keys(), (face): Shown => {
      const look = looks.find((look) => {
        return (
          look.face === face && look.layer === layer.name && look.plate === plate && look.map === map.name
        );
      });
      return look ? shownAt(look, date, ({ grid }) => ({ page, grid })) : NOTHING;
    });
    return faces.every((face) => face === NOTHING) ? [] : [{ ...layerSeen(shown), faces }];
  });
}
