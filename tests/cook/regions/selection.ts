import { directionOf } from '../../../contract/directions.ts';
import type { Id } from '../../../contract/names.ts';
import type { Child, HeadingOutside } from '../../../contract/outside.ts';
import type { PageName } from '../../../contract/pages.ts';
import { NO_PLATE, type Pair } from '../../../contract/places.ts';
import type { Direction } from '../../../contract/tiles.ts';
import { HEADING_HOLDS, HEADINGS_MEET } from '../../../contract/tilt.ts';
import { compareDates, type ExactDate } from '../../../contract/time/dates.ts';
import { isThere } from '../../../contract/time/life.ts';

/** A candidate index for the experiment. These descriptors are not part of a published world. */
export interface Span {
  readonly low: Direction;
  readonly high: Direction;
  readonly reach: number;
  readonly from: ExactDate;
  readonly until?: ExactDate;
}

export type Tree = Span & ({ readonly page: PageName } | { readonly sides: readonly [Tree, Tree] });
export interface Group extends Span {
  readonly page: PageName;
  readonly direct: boolean;
}
export interface Regions {
  readonly body: Id;
  readonly groups: readonly Group[];
}
export interface Cache {
  /** A missing page is not an empty page. */
  branch(page: PageName): Tree | undefined;
  leaves(page: PageName): readonly Child[] | undefined;
}

/** Keep moving plates, changing heights, nested districts and sources of light on the ordinary path. */
export function fixedLeaf(body: Id, { outside: o, looks, pictures, earlier }: Child) {
  const { place, ground: g } = o;
  if (
    o.parent !== body ||
    !place ||
    !('ground' in place) ||
    (place.plate ?? NO_PLATE) !== NO_PLATE ||
    !g ||
    (g.heights && o.life.end) ||
    g.life ||
    o.body ||
    o.inside ||
    o.becomes ||
    o.cameFrom ||
    o.light ||
    o.growth ||
    o.track ||
    o.swarms ||
    o.clouds ||
    o.catalogue ||
    o.maps.some((m) => m.name !== g.name || m.life || m.plates.length || m.picture || m.outlines) ||
    o.known ||
    o.typical ||
    o.lives ||
    o.climate ||
    looks.length ||
    pictures ||
    earlier ||
    o.flow ||
    o.headings
  )
    return undefined;
  const heading: HeadingOutside = {
    place: place.ground,
    ...(place.plate !== undefined && { plate: place.plate }),
    across: g.across,
    heading: g.heading,
    highest: g.highest,
  };
  return {
    point: directionOf(place.ground),
    heading,
    reach: Math.max(o.reach ?? 0, g.across / 2) + Math.max(0, g.highest) + Math.abs(place.height ?? 0),
  };
}

/** The caller supplies a conservative spherical search area. This is not a screen-space point test. */
export interface Area {
  readonly centre: Pair;
  readonly radius: number;
  readonly within: number;
  readonly date: ExactDate;
  /** Camera orientation is continuous even when a place is not yet inhabited. */
  readonly headingAtWidth?: number;
}

export function nearby(regions: Regions, cache: Cache, area: Area) {
  const { centre, radius, within, date, headingAtWidth } = area;
  if (
    !Number.isFinite(radius) ||
    radius <= 0 ||
    !Number.isFinite(within) ||
    within < 0 ||
    !Number.isFinite(centre[0]) ||
    Math.abs(centre[0]) > 180 ||
    !Number.isFinite(centre[1]) ||
    Math.abs(centre[1]) > 90 ||
    (headingAtWidth !== undefined && (!Number.isFinite(headingAtWidth) || headingAtWidth < 0))
  )
    throw new RangeError('Invalid area.');
  const eye = directionOf(centre);
  const held: PageName[] = [];
  const missing: PageName[] = [];
  const found: Child[] = [];
  const orientations: { id: Id; heading: HeadingOutside }[] = [];
  const headings =
    headingAtWidth === undefined ? undefined : (HEADING_HOLDS.goneAt + HEADINGS_MEET) * headingAtWidth;
  let boxes = 0,
    visited = 0;
  // The distance to an enclosing Cartesian box is a lower bound on the chord to every centre inside.
  // The chord is itself no longer than the arc. Test all faces, including neighbours of the owner's face.
  function close(low: Direction, high: Direction, reach: number, range: number) {
    const dx = Math.max(low[0] - eye[0], eye[0] - high[0], 0);
    const dy = Math.max(low[1] - eye[1], eye[1] - high[1], 0);
    const dz = Math.max(low[2] - eye[2], eye[2] - high[2], 0);
    const limit = (range + reach) / radius + 32 * Number.EPSILON;
    return dx * dx + dy * dy + dz * dz <= limit * limit;
  }
  function meets(b: Span) {
    boxes++;
    const live = compareDates(date, b.from) >= 0 && (!b.until || compareDates(date, b.until) < 0);
    return (
      (live && close(b.low, b.high, b.reach, within)) ||
      (headings !== undefined && close(b.low, b.high, b.reach, headings))
    );
  }
  function leaves(page: PageName) {
    const children = cache.leaves(page);
    if (!children) {
      missing.push(page);
      return;
    }
    held.push(page);
    for (const child of children) {
      visited++;
      const fixed = fixedLeaf(regions.body, child);
      if (!fixed) throw new Error('Wrong leaf under this body.');
      const { point, heading, reach } = fixed;
      if (isThere(date, child.outside.life) && close(point, point, reach, within)) found.push(child);
      if (headings !== undefined && close(point, point, reach, headings))
        orientations.push({ id: child.outside.id, heading });
    }
  }
  function walk(tree: Tree) {
    if (!meets(tree)) return;
    if ('page' in tree) leaves(tree.page);
    else {
      walk(tree.sides[0]);
      walk(tree.sides[1]);
    }
  }
  for (const group of regions.groups) {
    if (!meets(group)) continue;
    if (group.direct) {
      leaves(group.page);
      continue;
    }
    const tree = cache.branch(group.page);
    if (!tree) {
      missing.push(group.page);
      continue;
    }
    held.push(group.page);
    walk(tree);
  }
  const earlier = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  found.sort((a, b) => earlier(a.outside.id, b.outside.id));
  orientations.sort((a, b) => earlier(a.id, b.id));
  // An incomplete result may guide requests. It cannot withdraw the parent or authorise generated substitutes.
  const complete = missing.length === 0;
  return {
    held,
    missing,
    visited,
    boxes,
    complete,
    children: complete ? found : undefined,
    headings: complete ? orientations.map((v) => v.heading) : undefined,
  };
}
