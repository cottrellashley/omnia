import type { Catalogue } from './catalogues.ts';
import type { Cloud } from './clouds.ts';
import type { Shares } from './coarse-pictures.ts';
import type { Origin } from './descent.ts';
import type { Ground } from './ground.ts';
import type { GroundByDate } from './ground-by-date.ts';
import type { Growth } from './growth.ts';
import type { LivesOutside } from './lives.ts';
import type { EarlierLooks } from './looks.ts';
import type { OutlinesLink } from './outlines.ts';
import type { PageName } from './pages.ts';
import type { Body, Light, MapLayer, MapOnGlobe, Plate, PlateTurn, Track } from './parts.ts';
import type { Carrier, Pair } from './places.ts';
import type { Swarm } from './swarms.ts';
import type { Thing } from './things.ts';
import type { MapPieces } from './tiles-by-date.ts';
import type { ExactDate, Span } from './time/dates.ts';
import type { Life } from './time/life.ts';

/**
 * What a parent holds of a child: enough to draw it as a mark or as a ball, to be lit and darkened by it, to point at
 * it and to choose it. Nothing more is asked for until the child is chosen and close. The cook makes it out of the
 * child, so that the two can never disagree.
 */
export interface Outside
  extends Pick<
    Thing,
    | 'id'
    | 'names'
    | 'life'
    | 'parent'
    | 'place'
    | 'frame'
    | 'material'
    | 'state'
    | 'becomes'
    | 'rank'
    | 'flow'
  > {
  /** What fills it wherever nothing else in it lies, in order of date, where that changes. It has no `material` then. */
  readonly filledWith?: readonly FilledFrom[];
  /** What it came from, which stands in for it before its start. */
  readonly cameFrom?: readonly Origin[];
  /** The ball that it is, and what the ball goes through. What is no body, such as a system or a town, has none. */
  readonly body?: Pick<Body, 'life' | 'fastLook' | 'phases' | 'tilt'>;
  /**
   * Which way is up over the pieces of ground that lie on it, by the order of the things that have them. The body itself
   * tells it, so that the eye knows the way before the page with those things is here.
   */
  readonly headings?: readonly HeadingOutside[];
  /**
   * How far it ever reaches from its middle, in metres. Without a ball, that is the largest size that its recipe gives,
   * and where it gives none, as far as everything in the thing lies at most. On a ground that is as far as what the same
   * plate carries. With a ball, it is as far as all that goes round the ball lies at most, and is left out where nothing
   * lies further out than the ball itself. The lights of a catalogue never count for it, for they are the sky over a thing.
   */
  readonly reach?: number;
  /** How far it reaches by date, where its recipe gives more sizes than one. */
  readonly growth?: Growth;
  /**
   * All the light that everything in it gives together, as one lamp in its middle, in order of date. Before the first of
   * them it is dark. Left out where nothing in it gives any, and where its own ball is all that does.
   */
  readonly light?: readonly LightFrom[];
  /** How the line of its orbit is drawn, and when. */
  readonly track?: Pick<Track, 'look'> & { readonly life?: Life; readonly fastLook?: string };
  /** The maps on its ground. The cover of a piece of ground is one of them, and goes by the name of that piece. */
  readonly maps: readonly MapOutside[];
  /** The page with how warm and how wet it is all over its globe, by date. Left out where no recipe says so. */
  readonly climate?: PageName;
  /** The piece of ground round it that is seen from close by, where it has one. */
  readonly ground?: GroundOutside;
  /** The page that says which kinds of ground lay where on it, for all dates that anybody knows of (`known-ground.ts`). */
  readonly known?: PageName;
  /** What stands on its ground, for each plate that carries any of it. Left out where nothing does. */
  readonly lives?: readonly LivesOutside[];
  /**
   * The page with the rules for its ground wherever nobody has described it. Left out where nobody gives any. Its size is
   * not given, as with `inside`.
   */
  readonly typical?: PageName;
  /**
   * The swarms and the clouds that are parts of it. All of them follows from these few words and the date, so nothing
   * more is ever asked for. Left out where it has none.
   */
  readonly swarms?: readonly SwarmOutside[];
  readonly clouds?: readonly CloudOutside[];
  /** The lights round it that somebody has found one by one, where it has any. */
  readonly catalogue?: CatalogueOutside;
  /**
   * The page with the outsides of all that lies directly in it, where anything does. Its size is not given, because an
   * outside is itself in a page that is named by what it holds, and two machines may pack one page to two sizes. It is
   * never more than the limit for the first page of a thing just chosen.
   */
  readonly inside?: PageName;
}

export type SwarmOutside = Omit<Swarm, OfAnyPart>;
export type CloudOutside = Omit<Cloud, OfAnyPart>;

/** What has to be known of a catalogue before its lights are here, and the page that holds those. */
export interface CatalogueOutside extends Omit<Catalogue, OfAnyPart | 'lights'> {
  /** How many lights it has. */
  readonly count: number;
  /** How far from the middle the furthest of them stood, in metres. The page tells each length as a share of this. */
  readonly radius: number;
  /** How much the brightest of them gives out, in watts. The page tells what each gives out as a share of this. */
  readonly watts: number;
  /** How much light of the one that looks the faintest from the middle comes to there, in watts on each square metre. */
  readonly least: number;
  readonly page: PageName;
}

/** What a part says of itself that no picture needs. */
type OfAnyPart = 'kind' | 'of' | 'evidence' | 'account';

/** What has to be known of a piece of ground to look at it from its side, and to find what stands on it. */
export interface GroundOutside extends Pick<Ground, 'name' | 'across' | 'heading' | 'life' | 'fastLook'> {
  /** Nothing on it reaches higher than this, in metres above the ball, at any date. */
  readonly highest: number;
  /** Where its heights are found. Without them it lies as flat as the ball. */
  readonly heights?: HeightsLevels;
  /** What stands on it is made of this. Left out where nobody says so. */
  readonly built?: BuiltOutside;
}

/** What something is made of. Where no state is named, that is in the first one of its record. */
export interface Substance {
  readonly material: string;
  readonly state?: string;
}

/** What fills a thing from a date on. The first of a list may leave that out, and then does so from the start. */
export interface FilledFrom extends Substance {
  readonly from?: ExactDate;
}

/**
 * What the things on a ground are made of, for a view that comes close to them. A page with a thousand buildings does not
 * say it for each. So here stands, for each look of a wall and of a roof, what most buildings are made of that have it.
 */
export interface BuiltOutside {
  /** By the name that the kit has for the look. */
  readonly walls: Readonly<Record<string, Substance>>;
  readonly roofs: Readonly<Record<string, Substance>>;
  /** By the name that the kit has for the part. */
  readonly parts: Readonly<Record<string, Substance>>;
  /**
   * What is made of something else than most that looks like it, such as a statue of copper in a town of plain concrete. The
   * style of such a thing gives it a colour, and by that it is known. Left out where there is none.
   */
  readonly byColour?: readonly OfOneColour[];
}

/** A wall or a roof with one look and one colour, and what it is made of. */
export type OfOneColour = Substance & {
  /** The colour, as the kit writes it on a page. */
  readonly dye: number;
} & ({ readonly walls: string } | { readonly roof: string });

/**
 * The levels at which the heights of a ground are read. The directory names their pages as it names the tiles of its
 * cover, under the layer `heights`. A view at a finer level reads the finest, and one at a coarser level reads none.
 */
export interface HeightsLevels {
  readonly coarsest: number;
  readonly finest: number;
  /** No part of that ground lies lower than this, or higher than that, in metres above the ball. The ball lies between. */
  readonly lowest: number;
  readonly highest: number;
}

/** Where on a body a piece of ground lies, and which way on it is up in the picture. */
export interface HeadingOutside extends Pick<GroundOutside, 'across' | 'heading' | 'highest'> {
  /** Its middle, as that lies when the plate under it has turned by 0. */
  readonly place: Pair;
  readonly plate?: Carrier;
}

/** What has to be known of a map to find its tiles, and to find the plate that lies under a place. */
export interface MapOutside extends Pick<MapOnGlobe, 'name' | 'detail' | 'life' | 'fastLook'> {
  readonly plates: readonly PlateOutside[];
  /** The finest level of its tiles. Nothing in the map is smaller than what that level shows. */
  readonly finest: number;
  /**
   * How the pages of the directory for its tiles are cut by date. Left out where each of them tells all dates. `pieceAt`
   * finds the piece for a date.
   */
  readonly pieces?: MapPieces;
  /** The picture of the ground that lies under its layers, where it has one. */
  readonly picture?: PictureOutside;
  readonly layers: readonly LayerOutside[];
  /**
   * The pages with the outlines, whole, of its layers that move and are always shown, in order of date. The first starts
   * with the map. A map without such a layer has none, and no plate of it carries the place under the eye.
   * `pageOfOutlinesAt` finds the page for a date.
   */
  readonly outlines?: readonly OutlinesLink[];
}

/** A plate, with how it lies at each of its dates. How sure those are is left out, because no picture shows it. */
export interface PlateOutside extends Pick<Plate, 'name'> {
  readonly turns: readonly PlateLies[];
}

export interface PlateLies extends Pick<PlateTurn, 'pole' | 'by'> {
  readonly date: ExactDate;
}

/** What has to be known of the picture of a map to find its tiles, and to show them as they are at a date. */
export interface PictureOutside extends GroundByDate {
  /**
   * The finest level that any of its tiles has. It can be finer than that of the layers. Where a tile of some level is not
   * there, the ground shows what the nearest tile over it does.
   */
  readonly finest: number;
  /** Whether any of its tiles goes over into another one as time goes by. */
  readonly goesOver?: true;
  /** How long it takes to come in, from the start of its map on. Left out where it is there at once. */
  readonly takes?: Span;
}

export interface LayerOutside extends Omit<MapLayer, 'keys' | 'state'> {
  /**
   * Which state its material is in, from when on, in order of date. Before the first of them, and where there is none, it
   * is in the first state of its record.
   */
  readonly states?: readonly StateFrom[];
  /** What carries anything in it. Each of them has tiles of its own, and nothing else has any. */
  readonly carriers: readonly CarrierOutside[];
}

/** The state of a material from a date on. An entry without a state says that it is in the first one of its record again. */
export interface StateFrom {
  /** Left out where the first key of the layer has no date either: from the start of the map. */
  readonly from?: ExactDate;
  readonly state?: string;
}

/** What a thing gives as a lamp from a date on. While it is dark, there is no light in it. */
export interface LightFrom extends CutStart {
  readonly light?: Light;
}

/** All that one plate carries in a layer, or all in it that lies on no plate. */
export interface CarrierOutside {
  /** The plate by its name, or `none`. */
  readonly plate: Carrier;
  /**
   * A circle that all of its outlines keep within, on every date, as the globe lies when the plate has turned by 0. So
   * no tile has to be asked for that lies outside of it, but for the edge: a tile also tells how far off an outline is
   * on the ground beside it, up to 16 of its pixels. Left out, the outlines reach round half of the globe or more.
   */
  readonly circle?: Circle;
}

/** Everything on a globe that lies so many degrees from a middle, or less. */
export interface Circle {
  readonly middle: Pair;
  readonly degrees: number;
}

/** A child as the page of its parent holds it: its outside, and the coarse looks of its maps. */
export interface Child {
  readonly outside: Outside;
  /** The looks of each map on all of its dates, or only on the last ones where this page has no room for more. */
  readonly looks: readonly LookEntry[];
  /** The coarse pictures of its ground, for each map that has one. Left out where none has. */
  readonly pictures?: readonly CoarseEntry[];
  /** For each map of which this page tells only the last dates: since when it does, and the pages with all before that. */
  readonly earlier?: readonly EarlierLooks[];
}

/** The picture of a map, told coarsely enough for the page of its parent. `contract/coarse-pictures.ts` lays it out. */
export interface CoarseEntry {
  readonly map: string;
  /** Its place among the grids of the page, counted from 0. */
  readonly grid: number;
  /**
   * How far inside the land a place lies, on each face of the globe in their order, told as a coarse look tells it. Left out
   * where all of the ground is land.
   */
  readonly land?: readonly Covered<{ readonly grid: number }>[];
  /**
   * What the whole globe throws back on the whole: the shares of red, green and blue light. Left out where water is part of
   * it, because no picture says what that throws back.
   */
  readonly tone?: Shares;
}

/**
 * The coarse look of one face of a map, in one layer. It is a grid of distances as a tile is, over a whole face, and
 * `LOOK_PIXELS` across. So a thing that was only just chosen has a true picture until its tiles have come.
 */
export interface LookEntry {
  readonly map: string;
  readonly layer: string;
  readonly plate?: string;
  readonly face: number;
  /**
   * In order of date. A cut that names a grid gives its place among the grids of the page, counted from 0. On a page that
   * tells some of the dates, the first of them may have begun long before those.
   */
  readonly cuts: readonly Cut<{ readonly grid: number }>[];
  /** The first instant that nothing here serves. On a page for some of the dates it may lie after them. */
  readonly end: ExactDate;
}

/** What a piece of a layer shows from a date on. */
export type Cut<Grid> = CutStart & Covered<Grid>;

/**
 * What a piece of ground shows of a layer: the grid that is named, or no grid, where an outline covers the whole piece or
 * nothing of the layer is in it. Such a piece reads as a grid with 255 or with 0 in every place.
 */
export type Covered<Grid> = Grid | { readonly whole: true } | { readonly nothing: true };

export interface CutStart {
  readonly from: ExactDate;
  /**
   * A cut holds until the next one. Where it blends, it goes over into what the next one shows instead, by the share
   * that the date has gone of the way there.
   */
  readonly blends?: true;
  /** Where the ground of a picture goes over spot by spot, each on a date of its own. */
  readonly bySpot?: BySpot;
}

/**
 * How a picture goes over spot by spot into its usual look. The cut names the ground before, whose numbers say of each spot
 * when that one goes over (`contract/pictures.ts`). The next cut names the usual look, and begins once every spot has it.
 */
export interface BySpot {
  /** Since when spots have gone over. That can be long before this cut serves. */
  readonly since: ExactDate;
  /** How many levels coarser than its tile the ground before is told. Left out where it is as fine. */
  readonly coarser?: number;
  /**
   * Given where the tile has an older look of its own at first. That look tells the colours, and only the shores go over
   * spot by spot. The next cut names that look, and this is when every spot has come to the usual one, long after it.
   */
  readonly until?: ExactDate;
}
