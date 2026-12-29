import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { ballAt } from '../oracles/ground.ts';
import { headingsOn, tiltOf } from '../oracles/lean.ts';
import { drawnAt, pictureOf, seenAt } from '../oracles/picture.ts';
import { frameOf, groundAxes, groundOf, middleOf } from '../oracles/pin.ts';
import { exactly, precise, toNumber } from '../oracles/precise.ts';
import type { Spot } from '../oracles/rays.ts';
import { add, along, dot, type Vector } from '../oracles/vectors.ts';

/* Which place on a ground lies at a spot of a picture, and at which spot a place lies, worked out from the oracles alone. */

/** A pair of angles says where a place lies to some billionths of a metre. In a view as wide as this nobody sees that. */
export const CLOSEST = 0.01;

/** The sum of the products of two rows of numbers. */
const times = (one: Spot, other: Spot) => one[0] * other[0] + one[1] * other[1] + one[2] * other[2];

export function spotsIn(world: World) {
  /** How far from the middle of a ball its ground lies in the middle of a picture, in metres. All of it counts as high. */
  function farOut(view: View, body: Id): number {
    const picture = pictureOf(world, view);
    return Math.hypot(...seenAt(picture, middleOf(world, body, view.date))) * picture.width;
  }

  return {
    /**
     * The way from the middle of a ball to what a picture shows of its ground at a spot, along the axes of that ground.
     * Nothing, where the line of sight goes by beside it.
     */
    wayUnder(view: View, body: Id, [right, up]: readonly [number, number]): Spot | undefined {
      const picture = pictureOf(world, view);
      const { eye, perspective, width } = picture;
      const middle = seenAt(picture, middleOf(world, body, view.date));
      const from = [right - middle[0], up - middle[1], 0 - middle[2]] as const;
      const line = [-perspective * right, -perspective * up, 1] as const;
      const [square, half] = [times(line, line), times(from, line)];
      const under = half ** 2 - square * (times(from, from) - (farOut(view, body) / width) ** 2);
      if (under < 0) return undefined;
      const toward = (Math.sqrt(under) - half) / square;
      if (perspective * toward >= 1) return undefined;
      const seen = from.map((at, nth) => at + toward * (line[nth] as number)) as unknown as Spot;
      const long = Math.sqrt(times(seen, seen));
      return groundAxes(world, body, view.date).map((axis) => {
        return times(seen, eye.map((way) => toNumber(dot(way, axis))) as unknown as Spot) / long;
      }) as unknown as Spot;
    },

    /** Where a picture draws the place on the ground of a ball to which such a way leads. */
    drawnOn(view: View, body: Id, way: Spot): readonly [number, number] | undefined {
      const far = way.map((share) => precise(exactly(share * farOut(view, body)))) as unknown as Vector;
      const place = add(middleOf(world, body, view.date), along(groundAxes(world, body, view.date), far));
      return drawnAt(pictureOf(world, view), place);
    },

    hasPole,

    /**
     * How far a place on the ground of a ball is turned from the eye, in degrees: 0 right under it, 90 at the edge of the
     * disc, and more on the far side.
     */
    asideIn(view: View, body: Id, way: Spot): number {
      const { eye, perspective, width } = pictureOf(world, view);
      const middle = seenAt(pictureOf(world, view), middleOf(world, body, view.date));
      const axes = groundAxes(world, body, view.date);
      const up = eye.map((toward) => {
        return times(way, axes.map((axis) => toNumber(dot(toward, axis))) as unknown as Spot);
      }) as unknown as Spot;
      const high = farOut(view, body) / width;
      const place = up.map((share, nth) => (middle[nth] as number) + high * share) as unknown as Spot;
      const toEye = [-perspective * place[0], -perspective * place[1], 1 - perspective * place[2]] as const;
      const cosine = times(up, toEye) / Math.sqrt(times(toEye, toEye));
      return (Math.acos(Math.min(1, Math.max(-1, cosine))) * 180) / Math.PI;
    },

    /**
     * The body whose ground is in front in a view, and how large that is. Nothing, where a click has left depth over, so that
     * the picture looks past that ground.
     */
    groundIn(view: View): { readonly body: Id; readonly radius: number } | undefined {
      const { body } = (frameOf(world, view) === 'ground' && groundOf(world, view)) || {};
      const { radius } = (body && ballAt(world, body, view.date)) || {};
      if (!body || !radius || view.away?.perspective !== undefined || view.away?.before !== undefined) {
        return undefined;
      }
      return Math.abs(farOut(view, body) / radius - 1) < 0.1 ? { body, radius } : undefined;
    },

    /**
     * Whether the eye looks down about on a pole while a heading on that ground counts in part. Up goes round the pole there
     * as the eye goes by, so not every place can be held.
     */
    isRoundPole(view: View, body: Id): boolean {
      const tilt = tiltOf(world, view, 1);
      return headingsOn(world, body).length > 0 && tilt > 0 && tilt < 45 && hasPole(view, body);
    },
  };

  /** Whether the eye looks down about on a pole. No drag goes over that, so on the way out not every place can be held there. */
  function hasPole(view: View, body: Id): boolean {
    const [, , toEye] = pictureOf(world, view).above;
    const [, , pole] = groundAxes(world, body, view.date);
    return Math.acos(Math.min(1, Math.abs(toNumber(dot(toEye, pole))))) * farOut(view, body) < view.width;
  }
}
