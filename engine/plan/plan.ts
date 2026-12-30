import type { MapsAt } from '../../contract/climate-page.ts';
import type { Cloud } from '../../contract/clouds.ts';
import type { Shares } from '../../contract/coarse-pictures.ts';
import type { Reserve } from '../../contract/made.ts';
import type { Cell, Rule } from '../../contract/members.ts';
import type { Id } from '../../contract/names.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import type { Light } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import type { Swarm } from '../../contract/swarms.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Frame, Window } from '../../contract/view.ts';
import type { EjectaSeen } from './ejecta.ts';
import type { Box } from './eye.ts';
import type { RingsSeen } from './rings.ts';
import type { SamplesSeen } from './samples.ts';

/*
 * A plan says what the chip is to draw for one picture, and leaves it nothing to decide.
 *
 * It is plain data. It can be saved as text, read again and drawn again, and two plans can be compared field by field.
 *
 * Every length in it is a share of the width of the picture at its middle, so its short side is 1 however many pixels it
 * has. Every place is counted from that middle, so what lies near it keeps its place even in the small numbers of the
 * chip. With the ground in front, the middle is the place on the ground that lies under the eye.
 *
 * Every place and every radius is told as it lies in space. The chip brings it into perspective, by `Eye.perspective`.
 */

/** How far something lies from the middle of the picture as the eye sees it: to the right, up, and toward the eye. */
export type Spot = readonly [right: number, up: number, toward: number];

/** The three axes of a thing or of its ground, as the eye sees them. Each is 1 long. */
export type AxesSeen = readonly [x: Spot, y: Spot, z: Spot];

export interface Plan {
  readonly release: string;
  readonly window: Window;
  /** The date that the picture shows. The page may tell it. The chip gets no date. */
  readonly date: ExactDate;
  /**
   * How many seconds of the block pass in a second of watching. It is 0 while time stands still, and less than 0 where it
   * runs back. What comes and goes too fast to be seen is drawn as the mean of it.
   */
  readonly pace: number;
  /**
   * What the short side of the picture takes in at its middle, in metres. After a click it can be another one than that of
   * the view, which counts at the chosen thing.
   */
  readonly width: number;
  readonly chosen: Chosen;
  /** Where the eye stands. Nothing is drawn, and this is left out, while the chosen thing is not known. */
  readonly eye?: Eye;
  /** What draws the middle of the picture. It is left out with the eye. */
  readonly centre?: Centre;
  /** The crossings in scale that are under way, from the widest to the narrowest. */
  readonly crossings: readonly Crossing[];
  /** All that is there at the date and lies in the picture, from the top of the tree down. */
  readonly things: readonly ThingSeen[];
  readonly orbits: readonly OrbitSeen[];
  /** The bodies that give light, from the brightest at the middle of the picture down. */
  readonly lamps: readonly Lamp[];
  readonly shadows: readonly Shadow[];
  /** The rings round the balls. Left out where no ball in the picture has any. */
  readonly rings?: readonly RingsSeen[];
  /** Hot material in flight. Present only during a visible transfer. */
  readonly ejecta?: readonly EjectaSeen[];
  /** The globes that are drawn from tiles: two at most, from the middle of the picture outward. */
  readonly globes: readonly Globe[];
  /** What is strewn round the things in the picture, such as the stars of a galaxy and its gas. The farthest comes first. */
  readonly strewn: readonly Strewn[];
  /** The lights that somebody has found one by one. Left out where the picture shows none, or has no page of them yet. */
  readonly catalogue?: CatalogueSeen;
  /** Every body that shows as a point of light among the stars: one that gives light, or that throws it back. */
  readonly points: readonly PointSeen[];
  /** How bright a light of one watt is drawn that is one metre away. No point shines where it is 0. */
  readonly exposure: number;
  /** How the ground lies where a piece of it is seen from close by, one for each of those pieces. */
  readonly lands: readonly LandSeen[];
  /** What stands on the ground of the same balls: for each of them, all that lies on one plate, and all that lies on none. */
  readonly stays: readonly StaysSeen[];
  /** The samples of matter that the picture has come to, where it has. They are laid over all that the rest of it draws. */
  readonly samples?: SamplesSeen;
  /** What the plan was made from, and what it draws. None of it may go out while the picture stands. */
  readonly restsOn: RestsOn;
  /**
   * What this picture asks for and what is not held. With nothing here, the picture is settled. What is worth loading for
   * the pictures that come next is more than that, and `ahead.ts` in the brain says it in order.
   */
  readonly needs: readonly Need[];
  /** Whether something that came late is still coming out. Then the next picture differs, even if nobody does anything. */
  readonly isComingOut?: boolean;
}

/**
 * Whether everything that a picture asks for is there, and has come out in full. Only then is the picture promised to follow
 * from the view alone.
 */
export function isSettled({ needs, isComingOut = false }: Plan): boolean {
  return needs.length === 0 && !isComingOut;
}

/** The chosen thing at the date, and what the picture is about. */
export interface Chosen {
  /** What the view has chosen. The date never changes it. */
  readonly thing: Id;
  /**
   * Whether it is there at the date, by the rules of decision note D-0040. It is `not known yet` while the pages that
   * would say are on their way, and `not in the release` where there is no such thing.
   */
  readonly state: State;
  /** The chosen thing itself, or what stands in for it. */
  readonly about?: Id;
  /** Where the middle of that lies in the picture. */
  readonly at?: Spot;
}

export type State =
  'there' | 'not there yet' | 'gone' | 'became another' | 'not known yet' | 'not in the release';

export interface Eye {
  /** The frame that is in front. */
  readonly frame: Frame;
  /** With the ground in front, the body that it is of. */
  readonly ground?: Id;
  /**
   * The side that the middle is seen from. With the stars in front it is counted along the axes that keep still, and
   * with the ground in front it is the place that the eye stands over.
   */
  readonly from: Pair;
  /**
   * How far the picture is turned to the left, in degrees, from where the north of that side is at the top. With the ground
   * in front it is also the heading: the way on the ground that is up in the picture, from north toward east.
   */
  readonly turned: number;
  /** How far the eye leans back from straight above that place, in degrees: 0 from afar, and `TILT` close to a ground. */
  readonly tilt: number;
  /**
   * How many widths more the picture takes in for each width that one goes further off. The eye stands as many widths
   * before the middle as this goes into 1. A place so far to the right, up and toward the eye is drawn at
   * `[right, up] / (1 - perspective * toward)`, and is not drawn where the divisor is 0 or less. With 0 the picture is flat.
   */
  readonly perspective: number;
}

export interface Centre {
  /** Over a ground, the body that has it, also where the picture is about something that stands on it. */
  readonly thing: Id;
  readonly stage: 'deep space' | 'system' | 'surface' | 'specimen';
}

/**
 * A change of what a thing is drawn from: from its outside, as its parent holds it, to what lies in it and on it. It goes
 * on the way in to a thing. It goes back where a click has chosen another one, and the zoom leaves this one behind.
 */
export interface Crossing {
  readonly into: Id;
  /** How far it has gone: more than 0, and less than 1. It follows from the width, and from that of the last click. */
  readonly gone: number;
}

/** How far the sign of a mark reaches from where its middle is drawn, as a share of the short side of the picture. */
export const SIGN = 0.02;

/** How far a line reaches to either side of its place at most, as a share of the short side of the picture. */
export const LINE = 0.005;

/** A thing in the picture. */
export interface ThingSeen {
  readonly thing: Id;
  /** How it is drawn: as one of the globes of the plan, as a ball, as a mark, or by what lies in it. */
  readonly drawn: 'globe' | 'ball' | 'mark' | 'contents';
  readonly at: Spot;
  /** The radius of its ball at the date. Without a ball, how far it reaches then, or 0 where nothing says. */
  readonly radius: number;
  /**
   * How strong it is drawn: more than 0, and up to 1. It grows as the thing comes out of the mark of what it lies in. It
   * fades where the thing comes so near to the eye that it would stand in the way, and where a zoom leaves behind what a
   * click has kept in detail. It follows from the widths, and from how the things lie.
   */
  readonly strength: number;
  /**
   * How strong the sign of its mark is drawn, as a share of that. It is 1 for as long as a mark is all that there is to
   * show. The ball of a body grows over its sign, and that is gone once the ball is as large. The sign of a thing without
   * a ball fades as what lies in the thing comes out.
   */
  readonly sign: number;
  /**
   * How much of the ring round the point of that mark is there, from 0 to 1, where it makes room for the ring of something
   * that counts for more. The name goes with it, and the point stays. Left out where nothing is in its way.
   */
  readonly clear?: number;
  /**
   * How far before its own place that sign is drawn, in widths of the picture. What lies on a ground close by has its sign
   * over all that stands there, as its name is, so no house cuts the ring. Left out in space, and far from any ground.
   */
  readonly over?: number;
  readonly rank: number;
  readonly ball?: Ball;
  /** While only the mark of a body is drawn: what is seen of the body itself. A thing that is no body has none. */
  readonly afar?: Afar;
  /** The styles in which the view marks it. */
  readonly marks: readonly string[];
}

/** A body as its parent holds it. */
export interface Ball {
  readonly look: string;
  /**
   * While the body goes from one phase to the next: the look that it goes from, and how much of the way is gone, from 0
   * and less than 1. The two are mixed on the one surface before it is lit. It is left out where both look the same.
   */
  readonly from?: { readonly look: string; readonly gone: number };
  /** What it is made of. That changes in one step. */
  readonly material: string;
  /** Which of its states that is in. Without this, it is in the first one of its record. */
  readonly state?: string;
  /** The axes of its ground. */
  readonly axes: AxesSeen;
  /**
   * How much shorter it is from pole to pole than across, as a share of that. It is left out where the ball is round, and
   * every ball is by the time that the view lies flat on its ground.
   */
  readonly flat?: number;
  /**
   * The light that it gives at the date. It shines by that also where it is none of the lamps, which are the brightest few.
   * It is left out where the body gives none.
   */
  readonly light?: Light;
  /**
   * Whether the coarse looks of its ground are held, or it has none. While they are not, `layers` is empty because nobody
   * knows yet what lies there, and not because nothing does. So a part of the ground that no tile shows either is not here
   * yet, and nothing of it may be drawn.
   */
  readonly areLooksHeld: boolean;
  /** The coarse looks of the layers on its ground, from the lowest up. Where tiles cover all of it, they are left out. */
  readonly layers: readonly LookSeen[];
  /**
   * The coarse picture of its ground. It shows in place of every tile that the picture of the ground has not here. Left out
   * where its parent holds none, and as long as nothing of that picture has come in.
   */
  readonly coarse?: CoarseSeen;
  /**
   * What all of that ground throws back on the whole, and how far it has come in by the date. Left out where there is water
   * in it.
   */
  readonly tone?: { readonly shares: Shares; readonly come: number };
  /**
   * The climate that its land takes its colours from. It is left out while its page is not held, and where no layer of a map
   * lies open, because a picture of the ground has colours of its own.
   */
  readonly climate?: ClimateSeen;
}

/** The coarse picture of the ground of a ball, by its place in the page of the parent. */
export interface CoarseSeen {
  readonly page: PageName;
  readonly grid: number;
  /** Where the land in it lies on each face of the globe, as a coarse look has it. Left out where all of it is land. */
  readonly land?: readonly Grid[];
  /** How far the picture of the ground has come in by the date: more than 0, and up to 1. */
  readonly come: number;
}

/** The climate of a globe at a date: the page that holds it, and the two maps there that the date lies between. */
export interface ClimateSeen extends MapsAt {
  readonly page: PageName;
  /** How far it has come out, from 0 to 1. That is less than 1 for a moment where its page came late. */
  readonly come: number;
}

/** What is seen of a body from so far off that it is no more than a point: the colour of its ground, and its light. */
export type Afar = Pick<Ball, 'look' | 'from' | 'light' | 'tone'>;

/** One layer on a ball, or what one plate carries in it, cut from the six faces of its globe. */
export interface LookSeen extends LayerSeen {
  /** What each face shows, in the order of the faces. */
  readonly faces: readonly Shown[];
}

/** One layer of a map. Where plates carry what lies in it, each of them has one of these. */
export interface LayerSeen {
  readonly map: string;
  readonly layer: string;
  readonly plate?: string;
  readonly look: string;
  readonly material?: string;
  readonly state?: string;
  /** The axes that its tiles are cut along: those of the ground, turned with the plate. */
  readonly axes: AxesSeen;
  /**
   * Whether it lies under the picture of the ground. That is so where its map began before the one with the picture. All
   * such layers stand before the others.
   */
  readonly isBeneath?: true;
}

/** The same net as the street builder, sampled at the centre and further along its main street. */
export interface StreetNet {
  readonly middle: readonly [x: number, y: number];
  readonly turn: readonly [sine: number, cosine: number];
  /** Typical roof colour in screen bytes and the share of detached buildings. */
  readonly roofs?: readonly [red: number, green: number, blue: number, detached: number];
  readonly quarters: readonly { readonly winds: number; readonly turns: boolean; readonly rows: number }[];
}

/** A dated settlement in the view from above. */
export interface TownWash {
  /** In the ball's axes. The reach is in metres, as it is in a town's ground. */
  readonly up: Spot;
  readonly reach: number;
  readonly chance: number;
  readonly weight: number;
  readonly net?: StreetNet;
}
export interface Settlements {
  readonly reserves?: readonly Reserve[];
  readonly east: Spot;
  readonly north: Spot;
  readonly radius: number;
  readonly span: number;
  readonly towns: readonly TownWash[];
}

/** Endpoints of the farmed share of eligible land, in source cell order. */
export interface Countryside {
  readonly column: number;
  readonly row: number;
  readonly across: number;
  readonly cells: Float32Array;
  readonly gone: number;
}

/** A whole globe that is drawn from tiles. */
export interface Globe {
  /** Coordinates fixed to the carrier under the eye during continental drift. */
  readonly surveyAxes?: AxesSeen;
  /** Only while the dated settlement map can add to the picture seen from above. */
  readonly settlements?: Settlements;
  readonly countryside?: Countryside & { readonly strength: number; readonly radius: number };
  readonly of: Id;
  /**
   * How far the crossing from its ball to its tiles has gone, up to 1. Before that begins it is 0, and nothing but the
   * picture is drawn from tiles.
   */
  readonly gone: number;
  /** Its middle. */
  readonly at: Spot;
  readonly radius: number;
  /** The axes of its ground. */
  readonly axes: AxesSeen;
  /**
   * The land as it is seen from above. It lies over the layers of the maps that began before its own, and under all others.
   * It is its own look, and beyond its shores the body itself shows. A grid of it is a page with a picture, and never
   * `whole`.
   */
  readonly picture?: PictureSeen;
  /** How far that picture has come out: more than 0, and up to 1. Without this it has. */
  readonly pictured?: number;
  /** What the ground in it is like at the date. It is given wherever there is a picture. */
  readonly dated?: GroundAtDate;
  /** The layers that are shown, from the lowest up. Where none lies, the picture shows, or else the body itself. */
  readonly layers: readonly TiledLayer[];
}

/** All that says how the ground of a picture differs at the date from what its tiles show. */
export interface GroundAtDate {
  /** The way to the lamp that gives it the most light, along the axes of the ground. It is 1 long, or 0 without a lamp. */
  readonly lamp: Spot;
  /**
   * The sine of how high that lamp stands over the equator, to the north, and that of a quarter of its round before. How it
   * was at any time before follows from the two, because it goes up and down as a wave.
   */
  readonly season: readonly [now: number, before: number];
  /** How far the rounds pass too fast to be followed: from 0, where each has its seasons, up to 1, where all are as one. */
  readonly evened: number;
  /** How many of its lamps are lit by night, as a share. */
  readonly lit: number;
  /** How much of the most ice there ever was lies on it, as a share. */
  readonly ice: number;
  /** How high its sea stands, in metres over where the picture has it. */
  readonly sea: number;
}

export interface PictureSeen extends TiledLayer {
  /** While it comes in, how much of it shows over what lies under it: more than 0, and less than 1. */
  readonly come?: number;
}

export interface TiledLayer extends LayerSeen {
  /** The level of the picture. All its tiles are of this one. */
  readonly level: number;
  /** The level in time that is read. The picture asks for the grids of this one. */
  readonly halved: number;
  /**
   * How many pixels of the picture one pixel of a tile is across, where the globe lies nearest to the eye. They count at the
   * size at which colour is worked, and as those of a picture 720 pixels high where that is higher.
   */
  readonly stretched: number;
  /**
   * How much this level counts in colour and in light: from 0 as it comes in, up to 1 when its pixels are as large as
   * those of the picture. The level over it counts for the rest.
   */
  readonly counts: number;
  /** The tiles that the picture shows any part of, from its middle outward. */
  readonly tiles: readonly TileSeen[];
}

export interface TileSeen {
  readonly tile: Tile;
  /**
   * What is drawn there. While the grids of the level in time that the layer asks for are on their way, it can be read at
   * another one. Without it nothing that is true at the date is held, and the coarse look shows.
   */
  readonly shown?: Shown;
  /** Whose grid that is, where it is not that of the tile itself: a coarser one that lies over it. Then it counts in full. */
  readonly over?: Tile;
  /**
   * What the tile right over it shows, where that counts for the rest. It is left out where the level of the picture
   * counts in full, and while that other tile is not held. Then what is drawn counts for all.
   */
  readonly behind?: Shown;
  /**
   * What is drawn in place of all that while something is still on its way or has only just come: four parts at most. It
   * goes over evenly from what was drawn there before. Where the parts come to less than 1, the coarse look counts for the
   * rest.
   */
  readonly meanwhile?: readonly PartOfTile[];
}

/** One of the things that a tile is drawn from, side by side. */
export interface PartOfTile {
  readonly shown: Shown;
  /** Whose grids those are: those of the tile itself, or of a coarser one that lies over it. */
  readonly of: Tile;
  /** How much it counts: more than 0, and up to 1. */
  readonly counts: number;
}

/** What a piece of a layer shows at the date: one grid, or a blend of two. */
export interface Shown {
  readonly now: Grid;
  /** What it is on the way to, and the share of the way that is gone: 0 or more, and less than 1. */
  readonly next?: {
    readonly grid: Grid;
    readonly gone: number;
    /**
     * Where each spot goes over on a date of its own, which the first of the two tells. That one is so many levels coarser
     * than the other. Or only the shores go over so, and the other one tells the colours on all dates.
     */
    readonly bySpot?: { readonly coarser: number; readonly shoresAlone?: true };
  };
}

/** A grid of a page, by its place in that page. Or no grid, where the layer covers the whole piece or none of it. */
export type Grid = { readonly page: PageName; readonly grid: number } | 'whole' | 'nothing';

/** A piece of ground with its heights. It is drawn as a net of even squares, tile by tile. */
export interface LandSeen {
  /** The thing that it belongs to, and the ball that it lies on. */
  readonly of: Id;
  readonly on: Id;
  /** The axes that its tiles are cut along: those of the ground of the ball, turned with the plate that carries it. */
  readonly axes: AxesSeen;
  /** How far it has risen out of the picture from above: more than 0, and up to 1. Its heights are told as far as that. */
  readonly risen: number;
  /**
   * How much what covers it counts: more than 0, and up to 1. Until it is 1, the look of the ball lies under its cover, and
   * shows through that.
   */
  readonly covered: number;
  /**
   * How far that cover still has the colours of the ball: each wide piece of it is as light or dark there as the ball is, for
   * red, green and blue. More than 0, and up to 1. Left out where it has its own.
   */
  readonly toned?: number;
  /** How far under the ball its lowest places lie. It is 0 where none lies lower. */
  readonly under: number;
  /** How high its lowest and its highest places lie over the ball. */
  readonly between: readonly [low: number, high: number];
  /**
   * Where all of it that the picture shows would lie on level ground that is as high as the middle of the picture. High
   * ground is seen further up than that, and low ground further down.
   */
  readonly shown: Box;
  /** Where it ends. */
  readonly rim: RimSeen;
  /** Where snow lies on it, and ice on its water. Left out where none ever does, or where nobody tells of it. */
  readonly snow?: SnowSeen;
  /** All of one level, from the middle of the picture outward. */
  readonly tiles: readonly LandTile[];
}

/**
 * The numbers of snow round the middle of a picture, as `contract/ground-by-date.ts` has them. By those and by the date of
 * its globe a place is white on the ground on the same days as on the globe.
 */
export interface SnowSeen {
  /** They stand at the corners between the squares of a face of the globe, which has so many of them each way. */
  readonly face: number;
  readonly squares: number;
  /** The first corner, counted from the left and from the bottom of the face. */
  readonly first: readonly [x: number, y: number];
  /** So many corners as `SNOW_ACROSS` says each way, by rows from the bottom up. */
  readonly numbers: readonly number[];
  /**
   * The sine of the highest that the lamp ever stands over the equator. Where even that melts no snow, the ground itself is
   * told as one of ice and bare rock. Left out for a globe that goes round no lamp.
   */
  readonly highest?: number;
}
export const SNOW_ACROSS = 5;

/**
 * The rim of a piece of ground, which is round. What covers the ground goes over there into the look of the ball. All of it
 * is told on level ground that lies as high as the middle of the picture, and straight from one place to the other.
 */
export interface RimSeen {
  /** Where the middle of that ground lies in the picture. */
  readonly middle: Spot;
  /** How far from there the ground begins to go over, and how far off nothing of it is left. */
  readonly begins: number;
  readonly ends: number;
}

/** One contribution to a tile, kept in its own resolution and units. */
export interface LandSample {
  readonly page: PageName;
  /** Whose heights those are, where they are not those of the tile itself: a coarser one that lies over it. */
  readonly over?: Tile;
  /** How long one step of height is, including this survey's share of the change. */
  readonly step: number;
}

/** One tile of a piece of ground. Its net has the corners at which `contract/heights.ts` gives the heights. */
export interface LandTile {
  readonly tile: Tile;
  /** What is known of its heights. Without it the tile is drawn flat, because it is flat, or because no page is here yet. */
  readonly heights?: LandSample & { readonly beside?: LandSample };
  /** How far the height that the page counts from lies from the middle of the ball. */
  readonly radius: number;
  /** The corner of the net that lies nearest to the middle of the picture, and where it is at that height. */
  readonly near: Near;
}

/** A place in a tile, in whole steps from its left and its bottom, and where that lies in the picture. */
export interface Near {
  readonly across: number;
  readonly up: number;
  readonly at: Spot;
}

/** The line of an orbit ends close beside the eye: where the divisor of its perspective is less than this. */
export const LINE_ENDS = 1 / 16;

/**
 * What stands on the ground of a ball and comes and goes: all that one plate carries, or all that none does.
 *
 * The chip asks two things of each stay in the pages. Is it there at the date: `reached` is no less than the notch of its
 * start, and less than that of its end. And is it to be drawn by itself: it is at least so large, and lasts at least so
 * long.
 */
export interface StaysSeen {
  readonly of: Id;
  readonly plate?: string;
  /** How far the crossing into that ball has gone: more than 0, and up to 1. */
  readonly gone: number;
  /** The axes that the tiles are cut along: those of the ground, turned with the plate. */
  readonly axes: AxesSeen;
  /** How long a metre is. */
  readonly metre: number;
  /**
   * How far the ground has risen out of the picture from above: more than 0, and up to 1. All that stands on it grows by
   * that as well. The radius of a page counts it already, and whoever adds the height of a stay to that counts it there.
   */
  readonly risen: number;
  /**
   * How long something has to last to be drawn by itself, in seconds of the block. It is 0 while time stands still. When
   * time runs, whatever would come and go before anybody has seen it is summed up in the ground.
   */
  readonly shortest: number;
  /** What the year does there to all that grows. Without it, everything stands as it does at its best. */
  readonly year?: YearSeen;
  /** How many of the lamps on the ground of that ball are lit by night at the date, as a share. Without it all are. */
  readonly lit?: number;
  /** The pages that are held, each once. */
  readonly pages: readonly StaysPageSeen[];
}

/** What the year does at a date to whatever grows on a ground. Each is a share from 0 to 1. */
export interface YearSeen {
  /** How many of its leaves a tree has that lets them fall. */
  readonly leaves: number;
  /** How far they have turned yellow, red or brown. */
  readonly turned: number;
  /** How young they are. New leaves are lighter, and more yellow. */
  readonly young: number;
  /** How far grass has withered. */
  readonly withered: number;
}

/** A page with some of what stands on the ground, by its place and by the date. */
export interface StaysPageSeen {
  readonly page: PageName;
  /** How many stays it holds. */
  readonly many: number;
  /** The tile that the places in the page are counted in. */
  readonly tile: Tile;
  /** How far the height that the page counts from lies from the middle of the ball. */
  readonly radius: number;
  /**
   * How large something is as it begins to come out. At twice that it is out in full. So nothing is there all at once as
   * the view comes nearer. Where a place needs more pages than a picture may have, this grows from the middle outward.
   */
  readonly comesOut: number;
  /** The first step of size that is drawn, by `stepOfSize`. Whatever has it is at least so large. */
  readonly least: number;
  /** The last notch of the page that the date has reached, or -1. */
  readonly reached: number;
  /** Only the ground cover also reads a neighbouring survey. The share is negative for an earlier survey. */
  readonly beside?: { readonly reached: number; readonly share: number };
  /** The date in seconds from the middle of the notches. It tells how far something is built, never whether it is there. */
  readonly now: number;
  /**
   * How far its stays are sunk into the ground, from 0 to 1: where they stand in for others that are out by now, and where
   * the page has only just come. Then they rise from there. By as much they look like the ground that they stand on.
   */
  readonly sunk: number;
  /** How large each of those others counts as, in metres. Without it, every stay stands for itself. */
  readonly standsFor?: number;
  /**
   * Of what stands in for others, how far it has gone because those are out, from 0 to 1. The next picture goes on from
   * there, so nothing comes back for another one that is late. Left out for what stands for itself.
   */
  readonly gone?: number;
  /**
   * The pages in whose place it stands until they are here. A page borrowed from a neighbouring date shows only the
   * stays whose lives include the requested instant.
   */
  readonly instead?: readonly PageName[];
  /**
   * Said of the covers of a ground that is made by rules. They lie right beneath the others of their level of tiles, because
   * the picture shows them only until those have come out over them.
   */
  readonly isBeneath?: true;
  /**
   * A place in the tile, in whole steps of the page, and where it lies in the picture. It lies as near to the middle of
   * the picture as the tile does. All else in the page is worked out from here, so it is exact where it is seen.
   */
  readonly near: Near;
}

/** The orbit that a thing goes round on: a circle or an ellipse. */
export interface OrbitSeen {
  readonly of: Id;
  readonly look: string;
  /** What is seen from afar of the body that goes round on it, so that its line can have its colour. */
  readonly afar?: Afar;
  /** Where the thing is on it. The rest of the orbit is counted from here, so it is exact where the thing is. */
  readonly at: Spot;
  /**
   * From the middle of the orbit to the thing, and beside that the way it goes there. Each place on the orbit lies so much
   * of the first and so much of the second from the middle as the cosine and the sine of one angle say. On a circle both
   * are as long as the radius.
   */
  readonly out: Spot;
  readonly along: Spot;
  /** How strong the line is drawn: more than 0, and up to 1. */
  readonly strength: number;
  /**
   * How far the line has gone over from the trail of its thing into a ring that is as bright all round, because the thing
   * goes round too fast to be followed: up to 1. Without it, it is the trail.
   */
  readonly even?: number;
}

/** A body that gives light. */
export interface Lamp extends Light {
  readonly thing: Id;
  readonly at: Spot;
  readonly radius: number;
  /**
   * How much of the body itself is drawn, from 0 to 1. It gives its light all the same, but the glare round it goes with
   * the body, as when that comes too near to the eye.
   */
  readonly shows: number;
  /** How much glare there is round it, from 0 to 1, by how much of its light reaches the eye. */
  readonly glares: number;
}

/** A body that may stand between a lamp and another body in the picture. */
export interface Shadow {
  readonly on: Id;
  readonly of: Id;
  readonly lamp: Id;
  /** The body that throws it. It may lie outside the picture. */
  readonly at: Spot;
  readonly radius: number;
  /** How strong it falls: as strong as the body that throws it is drawn, before the eye comes too near to that. */
  readonly strength: number;
}

/**
 * A body as a point of light, for as long as its ball is too small to be seen as one. Round one that gives light, a glare
 * stays however near the eye is.
 */
export interface PointSeen {
  readonly of: Id;
  readonly at: Spot;
  readonly radius: number;
  /** What a lamp would give that is seen as bright from here. Of a body that gives no light, it is what it throws back. */
  readonly watts: number;
  readonly kelvin: number;
  readonly isLamp: boolean;
  readonly strength: number;
  /** Of a galaxy that looks too small to show any of its stars: how it lies in the picture, and how its arms are wound. */
  readonly disc?: SmallDisc;
}

export interface SmallDisc {
  /** Its up. It turns round that eastward, and its arms trail. */
  readonly up: Spot;
  /** The share of its light that lies in a flat disc. The rest is round, and looks the same from every side. */
  readonly flat: number;
  /** How much of its light lies in arms, from 0 up to 1. */
  readonly armed: number;
  /** A place in one of the arms, from its middle and in its radii. */
  readonly arm?: Spot;
  /** With how much of its light it is drawn, so that it is no brighter than looks well: more than 0, and up to 1. */
  readonly lit: number;
}

/** What is strewn round one thing: the swarms and the clouds that are a part of it. */
export interface Strewn {
  readonly of: Id;
  /** The middle of that thing. */
  readonly at: Spot;
  /** Its axes, which keep still. */
  readonly axes: AxesSeen;
  /** How strong all of it is drawn: more than 0, and up to 1. */
  readonly strength: number;
  readonly swarms: readonly SwarmSeen[];
  readonly clouds: readonly CloudSeen[];
}

interface Part {
  /** Which of the swarms, or of the clouds, of that thing it is. */
  readonly part: number;
  /** The radius of what it is spread over. */
  readonly radius: number;
  /** How far its arms have gone round, in degrees. */
  readonly arms: number;
  /** The share of it that is there at the date. */
  readonly there: number;
  /** Progress into the web, independent of the light at that date. Absent on older, fully gathered webs. */
  readonly gathering?: number;
}

/** A great many things of one sort. Each is laid out on the chip, from the rule. */
export interface SwarmSeen extends Part {
  readonly rule: Rule & Pick<Swarm, 'look'>;
  /** How far each of its bands has gone round, in degrees, from the innermost out. */
  readonly rounds: readonly number[];
  /** Its cells of which the picture shows anything. */
  readonly cells: readonly CellSeen[];
  /** The least light that one of its members needs to be seen, where 1 is that of a point whose middle is white. */
  readonly faintest: number;
  /** Where only those show that lie about as deep as the middle of the picture. */
  readonly focus?: Focus;
  /**
   * With how much of their light they are drawn. Where they stand for much that is smaller, they melt away before that. A
   * web behind a bright galaxy is drawn many times brighter than its own light. And what is only there in part comes and
   * goes as evenly as its share does.
   */
  readonly left: number;
}

/**
 * How deep a picture looks into a web, in widths. What lies as far from the eye as `away` shows in its full light, and so
 * much further off or nearer that shares out over `deep`, less and less of it.
 */
export interface Focus {
  readonly away: number;
  readonly deep: number;
}

export interface CellSeen {
  readonly cell: Cell;
  /** How many of its members may be seen, from the greatest on. */
  readonly members: number;
}

export interface CloudSeen extends Part {
  /** Two spatial samples and how far between them the cloud has come. */
  readonly field?: {
    readonly first: string;
    readonly next: string;
    readonly share: number;
    readonly kelvin: number;
  };
  /** How far a forming disc has come. Absent for an ordinary cloud. */
  readonly assembly?: number;
  readonly rule: Pick<Cloud, 'seed' | 'spread' | 'rags' | 'light' | 'dims'>;
  /**
   * With how much of its light it is drawn: more than 0, and up to 1. It is less than 1 while a part of it is there before
   * what is far darker, so that it comes and goes as evenly as its share does. And it is for an eye that stands within a
   * bright gas, which would see nothing but that.
   */
  readonly lit: number;
  /** Of the gas of a web only: what of it shows. */
  readonly web?: GasSeen;
}

/**
 * What a picture shows of the gas in a web. No eye could see it beside the galaxies, so it is drawn as bright as looks well,
 * whatever light it gives. `glows` is the share of that which the picture shows, from 0 to 1. Where that is 0, a plan names
 * the gas all the same: the chip takes a while to make the threads of a web ready, and begins with that ahead of time.
 */
export interface GasSeen {
  readonly focus: Focus;
  readonly glows: number;
}

/**
 * The lights of a catalogue. The chip has all of them from its page, and goes through every one for each picture. A picture
 * shows no more than one catalogue.
 *
 * While it is drawn, each member of a swarm that looks as bright from the middle of its thing as the faintest of its lights
 * makes way for it. Only what lies in a web does not, nor what goes round a thing in a ring.
 */
export interface CatalogueSeen {
  /** The thing that it is a part of. */
  readonly of: Id;
  readonly page: PageName;
  readonly count: number;
  /** The middle of that thing, and its axes, which keep still. */
  readonly at: Spot;
  readonly axes: AxesSeen;
  /** How far the furthest of the lights stood from there, in widths. The page tells each length as a share of this. */
  readonly radius: number;
  /** How much the brightest gives out, in watts. The page tells what each gives out as a share of this. */
  readonly watts: number;
  /** How much light of the one that looks the faintest from the middle comes to there, in watts on each square metre. */
  readonly least: number;
  /** How many seconds have gone by since each of them stood where its row says. Before that it is less than 0. */
  readonly since: number;
  /** How strong all of them are drawn: more than 0, and up to 1. The members of swarms make way by as much. */
  readonly strength: number;
  /** The least light that one needs to be seen, and with how much of their light they are drawn, as for a swarm. */
  readonly faintest: number;
  readonly left: number;
}

export interface RestsOn {
  /** The pages of the directory. */
  readonly directory: readonly PageAddress[];
  /**
   * The pages of content: the outsides, the coarse looks, the climates, the known ground, the tiles that are drawn, the
   * heights, what stands on the ground, the samples of matter, and the lights of a catalogue.
   */
  readonly pages: readonly PageName[];
  /**
   * Of the ground that is made by rules, the page that shows for each tile now. The next picture may want another one of
   * the same tile, and then this one stands in for that.
   */
  readonly made?: ReadonlyMap<string, PageName>;
}

/** A page that is not held: one of the directory, by its address, or one of content, by its name. */
export type Need =
  | { readonly directory: PageAddress }
  | { readonly outsides: PageName }
  | { readonly looks: PageName }
  | { readonly outlines: PageName }
  | { readonly climate: PageName }
  | { readonly knownGround: PageName }
  | { readonly typical: PageName }
  | { readonly here: PageName }
  | { readonly tile: PageName; readonly bytes: number }
  | { readonly picture: PageName; readonly bytes: number }
  | { readonly heights: PageName; readonly bytes: number }
  | { readonly stays: PageName; readonly bytes: number }
  | { readonly specimen: PageName; readonly bytes: number }
  | { readonly catalogue: PageName; readonly bytes: number };

/**
 * Where the order of what to ask for may stop until the next picture. At a `pause` it does so in any case. A `breath` comes
 * before each longer look at a picture that lies ahead, and there it stops where this picture has no more time for it.
 */
export type Stop = 'pause' | 'breath';
