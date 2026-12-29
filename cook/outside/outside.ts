import type { Colour, RoofStyle, Style } from '../../contract/buildings.ts';
import type { Cloud } from '../../contract/clouds.ts';
import { groundsOf, hasGround } from '../../contract/fit/ground.ts';
import type { Ground } from '../../contract/ground.ts';
import type { LivesOutside } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { OutlinesLink } from '../../contract/outlines.ts';
import type {
  BuiltOutside,
  CarrierOutside,
  CatalogueOutside,
  GroundOutside,
  HeadingOutside,
  LayerOutside,
  MapOutside,
  Outside,
  PictureOutside,
  StateFrom,
  Substance,
} from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { MapLayer, MapOnGlobe } from '../../contract/parts.ts';
import type { MapPicture } from '../../contract/pictures.ts';
import type { Carrier } from '../../contract/places.ts';
import type { Swarm } from '../../contract/swarms.ts';
import type { MapPieces } from '../../contract/tiles-by-date.ts';
import { numberOfRoofing, ROOFINGS } from '../../kit/looks/roofs.ts';
import { numberOfWalls, WALLS } from '../../kit/looks/walls.ts';
import { dyeOf } from '../../kit/templates/building/dress.ts';
import { lineOfRoof } from '../../kit/templates/building/from-recipe.ts';
import { mostStandingOn } from '../../kit/templates/building/standing.ts';
import type { Block, MapInBlock } from '../block.ts';
import { circleRound } from '../globe/circle.ts';
import { levelsOfHeights, rangeOf, reliefOf } from '../ground/heights.ts';
import { carriedBy } from '../map/keys.ts';
import { finestOfPicture } from '../map/pictures.ts';
import { finestLevel } from '../map/sheets.ts';
import { lightIn } from './light.ts';
import { largestRadius, reachOf } from './sizes.ts';

/** What a parent holds of a thing, made out of the recipes of that thing. The pages that it is to name come after. */
export function outsideOf(block: Block, id: Id): Outside {
  const thing = block.thing(id);
  const { names, life, parent, place, reach: growth, frame, material, state, becomes, rank, flow } = thing;
  const filledWith = thing.filledWith?.map(({ date, ...of }) => ({
    ...(date && { from: date.date }),
    ...of,
  }));
  const [ball, orbit, cameFrom] = [block.ball(id), block.orbit(id), block.origins(id)];
  const ground = block.ground(id);
  const headings = ball && hasGround(ball.phases) ? headingsOn(block, id) : [];
  const [reach, light, matter] = [reachOf(block, id), lightIn(block, id), block.matter(id)];
  const swarms = matter.flatMap((part) => (part.kind === 'swarm' ? [withoutSources(part)] : []));
  const clouds = matter.flatMap((part) => (part.kind === 'cloud' ? [withoutSources(part)] : []));
  return {
    id,
    names,
    life,
    ...(parent !== undefined && { parent }),
    ...(place && { place }),
    frame,
    ...(material !== undefined && { material }),
    ...(state !== undefined && { state }),
    ...(filledWith && { filledWith }),
    ...(becomes !== undefined && { becomes }),
    rank,
    ...(flow && { flow }),
    ...(cameFrom && { cameFrom }),
    ...(ball && {
      body: { ...lifeAndLook(ball), phases: ball.phases, ...(ball.tilt && { tilt: ball.tilt }) },
    }),
    ...(headings.length > 0 && { headings }),
    ...(reach > (ball ? largestRadius(ball) : 0) && { reach }),
    ...(growth && growth.sizes.length > 1 && { growth }),
    ...(light && { light }),
    ...(orbit && { track: orbit }),
    maps: block.maps(id).map((map) => mapOutside(block, map)),
    ...(swarms.length > 0 && { swarms }),
    ...(clouds.length > 0 && { clouds }),
    ...(ground && { ground: groundOutside(block, ground) }),
  };
}

/**
 * Which way is up over the pieces of ground on a body. Each lies round the place of its thing, however deep in the body
 * that is.
 */
function headingsOn(block: Block, body: Id): readonly HeadingOutside[] {
  const { under } = groundsOf({ get: block.thing }, (id) => hasGround(block.ball(id)?.phases));
  return block.things.flatMap((id): HeadingOutside[] => {
    const ground = block.ground(id);
    const { place } = ground ? block.thing(id) : {};
    if (!ground || !place || !('ground' in place) || under(id) !== body) return [];
    const { across, heading, highest } = groundOutside(block, ground);
    const { plate } = place;
    return [{ place: place.ground, ...(plate !== undefined && { plate }), across, heading, highest }];
  });
}

/** A swarm or a cloud as an outside holds it: all that it follows from, and not where anybody has it from. */
function withoutSources<Part extends Swarm | Cloud>(part: Part) {
  const { kind: _, of: __, evidence: ___, account: ____, ...rest } = part;
  return rest;
}

/** A ground of thousands of buildings is asked for twice: by its thing, and by the body that it lies on. */
const madeAlready = new WeakMap<Ground, GroundOutside>();

function groundOutside(block: Block, ground: Ground): GroundOutside {
  const made = madeAlready.get(ground) ?? madeOutside(block, ground);
  madeAlready.set(ground, made);
  return made;
}

function madeOutside(block: Block, ground: Ground): GroundOutside {
  const { name, across, heading } = ground;
  const [levels, relief] = [levelsOfHeights(block, ground), reliefOf(block, ground)];
  const range = relief ? rangeOf(relief) : { lowest: 0, highest: 0 };
  return {
    name,
    across,
    heading,
    ...lifeAndLook(ground),
    highest: range.highest + highestOn(ground).top,
    ...(levels && { heights: { ...levels, ...range } }),
    ...builtOn(ground),
  };
}

/**
 * What the things on a ground are made of. A look says what most of the buildings with it are made of, and nothing where
 * nobody says it of most of them. Where no building decides it, the style that is told first does.
 */
export function builtOn(ground: Pick<Ground, 'styles' | 'buildings' | 'parts'>): {
  readonly built?: BuiltOutside;
} {
  const { styles, parts } = ground;
  const counts = countedIn(ground);
  const mostOf = (named: (style: Style) => Surface) => {
    const looks = new Map<string, Map<string, { readonly of: Partial<Substance>; many: number }>>();
    for (const style of styles) {
      const { look, of } = named(style);
      const met = looks.get(look) ?? new Map<string, { readonly of: Partial<Substance>; many: number }>();
      looks.set(look, met);
      const word = wordOf(of);
      const one = met.get(word) ?? { of, many: 0 };
      met.set(word, one);
      one.many += counts.get(style.name) as number;
    }
    const most = [...looks].flatMap(([look, met]) => {
      const { of } = [...met.values()].reduce((best, one) => (one.many > best.many ? one : best));
      return isKnown(of) ? [[look, of] as const] : [];
    });
    return Object.fromEntries(most);
  };
  const [walls, roofs] = [mostOf(wallsOf), mostOf(roofOf)];
  const byColour = [
    ...otherThan(walls, styles.map(wallsOf)).map(({ look, ...other }) => ({ walls: look, ...other })),
    ...otherThan(roofs, styles.map(roofOf)).map(({ look, ...other }) => ({ roof: look, ...other })),
  ];
  const built: BuiltOutside = {
    walls,
    roofs,
    parts: Object.fromEntries(parts.map(({ name, ...of }) => [name, of])),
    ...(byColour.length > 0 && { byColour }),
  };
  return Object.values(built).some((said) => Object.keys(said).length > 0) ? { built } : {};
}

/** How many buildings of a ground have each of its styles. A recipe that tells of fewer than there are says it itself. */
export function countedIn({
  styles,
  buildings,
}: Pick<Ground, 'styles' | 'buildings'>): ReadonlyMap<string, number> {
  const counted = new Map<string, number>();
  for (const { style } of buildings) counted.set(style, (counted.get(style) ?? 0) + 1);
  return new Map(styles.map(({ name, many }) => [name, many ?? counted.get(name) ?? 0]));
}

/** The walls or the roof of a style: how they look, what they are made of, and the colour that the style gives them. */
interface Surface {
  readonly look: string;
  readonly of: Partial<Substance>;
  readonly colour?: Colour | undefined;
}

function wallsOf({ walls, colour, ...of }: Style): Surface {
  return { look: (WALLS[numberOfWalls(walls)] as (typeof WALLS)[number]).name, of: substanceIn(of), colour };
}

function roofOf({ roof: { shape, look, colour, ...of } }: Style): Surface {
  const { name } = ROOFINGS[numberOfRoofing(look, shape === 'flat')] as (typeof ROOFINGS)[number];
  return { look: name, of: substanceIn(of), colour };
}

function substanceIn({ material, state }: Partial<Substance>): Partial<Substance> {
  return { ...(material !== undefined && { material }), ...(state !== undefined && { state }) };
}

function isKnown(of: Partial<Substance>): of is Substance {
  return of.material !== undefined;
}

function wordOf({ material, state }: Partial<Substance>): string {
  return JSON.stringify([material, state]);
}

/** Of what is made of something else than most with its look, each colour once. Without a colour nobody could tell it apart. */
function otherThan(
  usual: Readonly<Record<string, Substance>>,
  surfaces: readonly Surface[],
): readonly (Substance & { readonly look: string; readonly dye: number })[] {
  const others = new Map<string, Substance & { readonly look: string; readonly dye: number }>();
  for (const { look, of, colour } of surfaces) {
    if (!isKnown(of) || colour === undefined || wordOf(of) === wordOf(usual[look] ?? {})) continue;
    const dye = dyeOf(colour);
    const key = `${look} ${dye}`;
    if (!others.has(key)) others.set(key, { look, dye, ...of });
  }
  return [...others.values()];
}

/** How high the highest building on a ground reaches over its foot, in metres, and which of them it is. */
export function highestOn({ styles, buildings }: Ground): { readonly top: number; readonly at?: number } {
  const roofs = new Map(styles.map(({ name, roof }) => [name, roof]));
  let highest: { top: number; at?: number } = { top: 0 };
  for (const [at, building] of buildings.entries()) {
    const roof = roofs.get(building.style) as RoofStyle;
    const top = building.height + lineOfRoof(building, roof).height + mostStandingOn(roof);
    if (top > highest.top) highest = { top, at };
  }
  return highest;
}

/** What an outside says of the pages of a thing. They are made before it. */
export interface PagesNamed {
  /** The page with all that lies in the thing. */
  readonly inside?: PageName | undefined;
  /** The pages with the outlines of its maps, whole, in order of date and by the names of the maps. */
  readonly outlines: ReadonlyMap<string, readonly OutlinesLink[]>;
  /** The page with the known ground of the globe that it is. */
  readonly known?: PageName | undefined;
  /** How the lists of the tiles of its maps are cut by date, by the names of the maps, for those that are. */
  readonly pieces?: ReadonlyMap<string, MapPieces>;
  /** The page with the climate of its globe, and that with the rules for its ground where no recipe tells of any. */
  readonly climate?: PageName | undefined;
  readonly typical?: PageName | undefined;
  /** What stands on its ground, by the plates that carry it. The pages of that are found through the directory. */
  readonly lives?: readonly LivesOutside[] | undefined;
  /** Its catalogue, which names the page with the lights. */
  readonly catalogue?: CatalogueOutside | undefined;
}

/** An outside with the pages that it is to name. */
export function naming(outside: Outside, named: PagesNamed): Outside {
  const { inside, outlines, known, pieces, climate, typical, lives, catalogue } = named;
  const maps = outside.maps.map((map): MapOutside => {
    const [pages, cut] = [outlines.get(map.name), pieces?.get(map.name)];
    return { ...map, ...(cut && { pieces: cut }), ...(pages !== undefined && { outlines: pages }) };
  });
  return {
    ...outside,
    maps,
    ...(climate !== undefined && { climate }),
    ...(typical !== undefined && { typical }),
    ...(known !== undefined && { known }),
    ...(lives && { lives }),
    ...(catalogue && { catalogue }),
    ...(inside !== undefined && { inside }),
  };
}

function mapOutside(block: Block, map: MapInBlock): MapOutside {
  const { name, detail, plates, picture, told = [], layers } = map;
  return {
    name,
    detail,
    ...lifeAndLook(map),
    plates: plates.map(({ name, turns }) => {
      return { name, turns: turns.map(({ date: { date }, pole, by }) => ({ date, pole, by })) };
    }),
    finest: finestLevel(block, map),
    ...(picture && { picture: pictureOutside(picture) }),
    layers: [...told.map((layer) => ({ ...layer, carriers: [] })), ...layers].map((layer): LayerOutside => {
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

function pictureOutside({ sheets, takes, ...byDate }: MapPicture): PictureOutside {
  return {
    finest: finestOfPicture(sheets),
    ...(sheets.some(({ takes, before }) => takes ?? before) && { goesOver: true }),
    ...(takes && { takes }),
    ...byDate,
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
