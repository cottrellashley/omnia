import { seedIn } from '../../../contract/seeds.ts';
import { type KindOfGround, SURFACES, type Surface, type TypicalGround } from '../../../contract/typical.ts';
import type { AtCorners, Here } from './here.ts';
import { hillsOf } from './hills.ts';
import { FAR } from './pixels.ts';
import { markOf, metresIn, type NumberAt, patchesOf } from './rough.ts';
import { type PagesOfMaps, type PlaceOnGlobe, surfacesIn } from './surfaces.ts';

/*
 * The ground at every place of a tile: which kind it is, and how high it lies.
 *
 * What is there is told for a piece of the globe (`here.ts`): its surfaces, and how much of each surface every kind has in
 * the corners of that piece. Between the corners the shares go over evenly. Where two kinds share a surface, one noise is
 * dealt out among them, so that each has just as much of the ground as its share says. So every place has one kind.
 */

/** All that a page of made ground is made from. */
export interface GroundToMake {
  readonly rules: TypicalGround;
  /** The radius of the globe in metres. */
  readonly radius: number;
  readonly here: Here;
  readonly pages: PagesOfMaps;
}

/** A kind of ground that lies on a surface there. */
export interface KindThere {
  /** Its place in the rules. */
  readonly which: number;
  readonly of: KindOfGround;
  /** The surface, by its place among those that are there. */
  readonly on: number;
}

export interface GroundThere {
  readonly kinds: readonly KindThere[];
  /** Goes to a place. All that the others say is then said of that one. */
  goTo(place: PlaceOnGlobe): void;
  /** How far the place lies inside of each kind, in metres. For the one that it has, that is more than 0. */
  readonly inside: Float64Array;
  /** The kind that the place has, by its place among those that are there, or -1 where no kind suits it. */
  kind(): number;
  /** How high the ground lies there, in metres over the globe. */
  height(): number;
  /** Which of the things that a kind of ground asks for stands there, for a number that is thrown. */
  thing(kind: number, sort: string, thrown: number): number | undefined;
}

/** Water lies flat, and so does what floats on it in pieces. All other ground rises out of it from its shore on. */
const FLAT: readonly Surface[] = ['sea', 'loose ice on the sea'];
/** So many metres from the shore the hills have their full height, */
const RISES_OVER = 300;
/** and so many to each side of the line between two surfaces, those of the one have gone over into those of the other. */
const GOES_OVER = 200;

/** Where two kinds meet, their patches are so many metres across. */
const PATCHES_OF_KINDS = 900;

/** The ground, for whoever looks at places that lie so far apart, in metres. */
export function groundThere({ rules, radius, here, pages }: GroundToMake, apart: number): GroundThere {
  const { surfaces, sheets } = here;
  const kinds = surfaces.flatMap(({ kinds }, on): KindThere[] => {
    return kinds.map(([which]) => ({ which, of: rules.kinds[which] as KindOfGround, on }));
  });
  const insideOf = sheets && surfacesIn(sheets, rules, { radius, pages, apart });
  const all = new Float64Array(SURFACES.length);
  const which = surfaces.map(({ is }) => SURFACES.indexOf(is));
  const isFlat = surfaces.map(({ is }) => FLAT.includes(is));
  const shares = surfaces.map(({ kinds }) => sharesIn(kinds));
  const areMany = surfaces.some(({ kinds }) => kinds.length > 1);
  const dealt = areMany ? patchesOf(seedIn(rules.seed, KINDS), PATCHES_OF_KINDS, apart) : undefined;
  const hills = kinds.map(({ which }): NumberAt => hillsOf(rules, which, apart));
  const inside = new Float64Array(kinds.length);
  const ofSurface = new Float64Array(surfaces.length);
  let [x, y, z] = [0, 0, 0];
  let on: PlaceOnGlobe | undefined;

  return {
    kinds,
    inside,
    goTo(place) {
      on = place;
      [x, y, z] = [radius * place.way[0], radius * place.way[1], radius * place.way[2]];
      insideOf?.(place, all);
      const noise = dealt ? dealt(x, y, z) : 0;
      let at = 0;
      for (const [surface, { of, sum }] of shares.entries()) {
        const far = insideOf ? (all[which[surface] as number] as number) : FAR;
        ofSurface[surface] = far;
        const whole = sum(place);
        let before = 0;
        for (const shareOf of of) {
          const share = whole > 0 ? shareOf(place) / whole : 0;
          inside[at] = Math.min(far, inPart(noise, before, share));
          before += share;
          at += 1;
        }
      }
    },
    kind() {
      let [most, best] = [0, -1];
      for (const [at, far] of inside.entries()) if (far > most) [most, best] = [far, at];
      return best;
    },
    height() {
      let [height, weights, wet] = [0, 0, -FAR];
      let at = 0;
      for (const [surface, { of, sum }] of shares.entries()) {
        const far = ofSurface[surface] as number;
        const from = at;
        at += of.length;
        if (isFlat[surface]) {
          wet = Math.max(wet, far);
          continue;
        }
        const weight = softly((far / GOES_OVER + 1) / 2);
        const whole = weight > 0 && on ? sum(on) : 0;
        if (whole === 0) continue;
        weights += weight;
        for (const [nth, shareOf] of of.entries()) {
          const share = shareOf(on as PlaceOnGlobe) / whole;
          if (share > 0) height += weight * share * (hills[from + nth] as NumberAt)(x, y, z);
        }
      }
      return weights > 0 ? (softly(-wet / RISES_OVER) * height) / Math.max(1, weights) : 0;
    },
    thing(kind, sort, thrown) {
      const surface = surfaces[(kinds[kind] as KindThere).on];
      if (!surface || !on) return undefined;
      let sum = 0;
      const met = surface.things.filter(([thing]) => rules.things[thing]?.sort === sort);
      for (const thing of met) sum += between(thing, on);
      let left = thrown * sum;
      for (const thing of met) {
        left -= between(thing, on);
        if (left < 0) return thing[0];
      }
      return undefined;
    },
  };
}

/** The seed of the noise that is dealt out among the kinds lies apart from those of their hills. */
const KINDS = 100_000;

/** How far inside of its part of a noise a number lies, in metres on the ground, for one part out of all of it. */
function inPart(noise: number, before: number, share: number): number {
  const from = before <= 0 ? FAR : (noise - markOf(before)) * metresIn(PATCHES_OF_KINDS);
  const to = before + share >= 1 ? FAR : (markOf(before + share) - noise) * metresIn(PATCHES_OF_KINDS);
  return Math.min(from, to);
}

/** How much of the ground some things have at a place, and all of them together. */
function sharesIn(all: readonly AtCorners[]) {
  const of = all.map((one) => (place: PlaceOnGlobe) => between(one, place));
  const sum = (place: PlaceOnGlobe) => {
    let sum = 0;
    for (const one of all) sum += between(one, place);
    return sum;
  };
  return { of, sum };
}

/** What stands between the four corners of a piece. */
function between([, a, b, c, d]: AtCorners, { inCell: [across, up] }: PlaceOnGlobe): number {
  const low = a + across * (b - a);
  return low + up * (c + across * (d - c) - low);
}

/** From 0 to 1, with no bend at either end. */
export function softly(share: number): number {
  const at = Math.min(1, Math.max(0, share));
  return at * at * (3 - 2 * at);
}
