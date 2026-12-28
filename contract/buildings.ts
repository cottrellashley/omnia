import { substance } from './any-part.ts';
import { type Sureness, sureness } from './evidence.ts';
import { areaOf, type Corners, crossingIn, holdsNothing, shareWithin } from './footprints.ts';
import { type Offset, offset } from './plane.ts';
import {
  andThen,
  eachNamed,
  type Given,
  inside,
  list,
  name,
  number,
  oneOf,
  optional,
  type Reader,
  record,
  refuse,
  say,
  words,
} from './reading.ts';
import type { Terms } from './release.ts';
import { isWithin, type Life, lifeOnGround } from './time/life.ts';

/*
 * A building, by what somebody can know of it who has only a map: the line round its foot, how high it stands, what its
 * roof is like, and when it was there. The walls and the roof are made out of that, in the same way for every building
 * of every town. A building that deserves more is handed in as a whole model.
 */

/** How the roof of a building is shaped. */
export const ROOFS = ['flat', 'gabled', 'hipped', 'pyramid', 'shed', 'dome'] as const;
export type RoofShape = (typeof ROOFS)[number];

/** A colour as a screen shows it, in white light: how much red, green and blue, in six digits from 0 to 9 and a to f. */
export type Colour = string;

/** What many buildings of a town have in common. Each building names its style, and may differ from it. */
export interface Style {
  readonly name: string;
  /** The look of the walls, and what they are made of. */
  readonly walls: string;
  readonly material?: string;
  /** Which of its states that is in. Without this, it is in the first one of its record. */
  readonly state?: string;
  readonly colour?: Colour;
  readonly roof: RoofStyle;
  /** How high a floor is, and how far one window lies from the next, in metres. Without them the walls have no windows. */
  readonly floor?: number;
  readonly bay?: number;
}

export interface RoofStyle {
  readonly shape: RoofShape;
  readonly look: string;
  /** What lies on it, and in which state. A roof may be of water that is frozen. */
  readonly material?: string;
  readonly state?: string;
  readonly colour?: Colour;
  /** How steep it is, in degrees. A flat roof has none, and nor has a dome. Without it, a roof is as steep as most are. */
  readonly pitch?: number;
  /** How high the rim round a flat roof stands over the roof, in metres. Without it there is no rim. */
  readonly rim?: number;
  /**
   * What stands on a flat roof that has room for it: the houses of lifts and stairs, pieces of plant, and water tanks on
   * legs. Each says how likely it is, from 0 to 1. Without it there are none.
   */
  readonly lifts?: number;
  readonly plant?: number;
  readonly tanks?: number;
}

/** How steep a roof is of which nobody has said it. */
export const USUAL_PITCH = 30;

export interface Building {
  readonly style: string;
  /** The corners of its foot, in order, whichever way round. */
  readonly outline: readonly Offset[];
  /** The lines round the yards inside it, which are open to the sky. */
  readonly yards?: readonly (readonly Offset[])[];
  /** How high its walls reach over the ground, up to where the roof begins. */
  readonly height: number;
  /** How high over the ground it begins, for a piece that stands on another, or that hangs over a street. */
  readonly from?: number;
  /** How far the highest line of its roof lies over the walls. Without it, that follows from how steep the style is. */
  readonly roofHeight?: number;
  /** The way that the highest line of its roof runs, in degrees from north toward east. Without it, the longer way. */
  readonly along?: number;
  /** Its own colours, where they differ from those of its style. */
  readonly wallColour?: Colour;
  readonly roofColour?: Colour;
  /** When it was there. Without this, for as long as the ground is. */
  readonly life?: Life;
  /**
   * When the whole of it was there, where this is what it was like in some of those years alone. A building that got one
   * more storey is told as two, each with a life of its own, and both with the life of the whole.
   */
  readonly whole?: Life;
  /** How sure it is, where that differs from what the evidence of the ground says of its buildings. */
  readonly sure?: Sureness;
}

export const colour: Reader<Colour> = words(
  'a colour as "#" and six digits from 0 to 9 and a to f, as in "#c8b69a"',
  /^#[\da-f]{6}$/,
);

const moreThanNothing = number('metres, more than 0', (length) => length > 0);
const degrees = number('degrees, from 0 up to 360', (angle) => angle >= 0 && angle < 360);
const pitch = number('degrees, more than 0 and less than 85', (angle) => angle > 0 && angle < 85);
const rim = number('metres, more than 0 and up to 5', (height) => height > 0 && height <= 5);
const likely = number('how likely it is, from 0 to 1', (share) => share >= 0 && share <= 1);

/** What the walls or the roof of a style are made of. */
const builtOf = optional(substance('A building is made of something. Name that, or leave "material" out.'));

/** What only a flat roof can have. */
const ON_FLAT_ROOFS = ['rim', 'lifts', 'plant', 'tanks'] as const;

const roofStyle: Reader<RoofStyle> = andThen(
  record<RoofStyle>({
    shape: oneOf(...ROOFS),
    look: name,
    material: builtOf,
    state: optional(name),
    colour: optional(colour),
    pitch: optional(pitch),
    rim: optional(rim),
    lifts: optional(likely),
    plant: optional(likely),
    tanks: optional(likely),
  }),
  (roof, given) => {
    const { shape, material, state } = roof;
    if (state !== undefined && material === undefined) {
      say(inside(given, 'state'), 'This names a state, and nothing says of what. Give the "material" too.');
    }
    if ((shape === 'flat' || shape === 'dome') && roof.pitch !== undefined) {
      return refuse(inside(given, 'pitch'), `A roof that is ${shape} has no slope. Leave "pitch" out.`);
    }
    const wrong = ON_FLAT_ROOFS.find((field) => shape !== 'flat' && roof[field] !== undefined);
    if (wrong === undefined) return roof;
    return refuse(
      inside(given, wrong),
      `Only a flat roof has "${wrong}", and this one is ${shape}. Leave it out.`,
    );
  },
);

/** The styles of a town, each under a name of its own. */
export const styles: Reader<readonly Style[]> = eachNamed(
  record<Style>({
    name,
    walls: name,
    material: builtOf,
    state: optional(name),
    colour: optional(colour),
    roof: roofStyle,
    floor: optional(moreThanNothing),
    bay: optional(moreThanNothing),
  }),
  0,
);

export function building(terms: Terms): Reader<Building> {
  const fields = record<Building>({
    style: name,
    outline: list(offset, 3),
    yards: optional(list(list(offset, 3), 0)),
    height: moreThanNothing,
    from: optional(moreThanNothing),
    roofHeight: optional(moreThanNothing),
    along: optional(degrees),
    wallColour: optional(colour),
    roofColour: optional(colour),
    life: optional(lifeOnGround(terms)),
    whole: optional(lifeOnGround(terms)),
    sure: optional(sureness),
  });
  return andThen(fields, (building, given) => {
    const { from = 0, height, outline, yards = [] } = building;
    if (from >= height) {
      say(inside(given, 'from'), `This begins at ${from} m, and its walls end at ${height} m. Give less.`);
    }
    if (building.whole && !building.life) {
      say(inside(given, 'whole'), 'Say in "life" in which of these years the building was like this.');
    }
    if (building.whole && building.life && !isWithin(building.life, building.whole)) {
      say(
        inside(given, 'whole'),
        'The whole of a building is there for all of its "life". Let this start no later, and end no earlier.',
      );
    }
    const crossing = crossingIn(outline);
    if (crossing) {
      const [east, north] = crossing.map((metres) => Math.round(metres * 10) / 10 + 0);
      const said = `This line crosses itself at [${east}, ${north}], so part of the building would be inside out. Give the corners in order, as somebody meets them who walks round it.`;
      say(inside(given, 'outline'), said);
    }
    if (holdsNothing(outline)) {
      say(inside(given, 'outline'), 'Nothing lies inside this line. Give the corners in order.');
    }
    withinWalls(outline, yards, given);
    return building;
  });
}

/** Refuses a yard that no building could have. One that touches a wall, or lies a little over it, is no such yard. */
function withinWalls(outline: Corners, yards: readonly Corners[], given: Given): void {
  for (const [at, yard] of yards.entries()) {
    const [own, all] = [Math.abs(areaOf(yard)), Math.abs(areaOf(outline))];
    if (own >= all) {
      const said = `This yard holds ${Math.round(own)} square metres, and the line round the building ${Math.round(all)}, so nothing would be left to build. Correct one of the two lines.`;
      say(inside(given, 'yards', at), said);
    }
    if (shareWithin(yard, outline) >= 0.5) continue;
    const said =
      'More than half of this yard lies outside of its building. A yard is a hole in the building round it. Move it, or leave it out.';
    say(inside(given, 'yards', at), said);
  }
}

/** Refuses a building whose style nobody describes, and one that asks for what its style cannot have. */
export function withStyles(buildings: readonly Building[], styles: readonly Style[], given: Given): void {
  const known = new Map(styles.map((style) => [style.name, style]));
  for (const [at, { style, roofHeight }] of buildings.entries()) {
    const shape = known.get(style)?.roof.shape;
    if (shape === undefined) {
      say(
        inside(given, 'buildings', at, 'style'),
        `This ground has no style "${style}". Correct the name, or add it to its "styles".`,
      );
    }
    if (shape === 'flat' && roofHeight !== undefined) {
      const said = `The style "${style}" has a flat roof, and that has no height of its own. Leave "roof height" out, or give a style with another roof.`;
      say(inside(given, 'buildings', at, 'roof height'), said);
    }
  }
}
