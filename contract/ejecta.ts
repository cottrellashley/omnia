import { share } from './amounts.ts';
import { directionOf, dot } from './directions.ts';
import { metres, type Pair, pair } from './places.ts';
import { andThen, number, record, refuse } from './reading.ts';
import { inSeconds, type Span } from './time/dates.ts';
import { type Dating, onceRound } from './time/life.ts';

/**
 * A prescribed transfer of hot material. The host phase starts at contact.
 * Directions are in the body's fixed frame, independent of its spinning surface.
 * Each pole sets the positive sense of motion through the corresponding direction.
 */
export interface Ejecta {
  readonly seed: number;
  readonly from: Pair;
  readonly pole: Pair;
  /** The first place and circular orbit of the collected material. */
  readonly to: Pair;
  readonly axis: Pair;
  readonly distance: number;
  readonly period: Span;
  /** When collection begins, and how long it takes. */
  readonly after: Span;
  readonly takes: Span;
  /** Kilograms thrown out, shares returning and escaping, and the share of the balance already in the first core. */
  readonly mass: number;
  readonly fallback: number;
  readonly escape: number;
  readonly core: number;
}

export function ejecta(dating: Dating) {
  const span = onceRound(dating);
  return andThen(
    record<Ejecta>({
      seed: number('a whole seed from 1 to 16777215', (x) => Number.isInteger(x) && x > 0 && x < 2 ** 24),
      from: pair,
      pole: pair,
      to: pair,
      axis: pair,
      distance: metres,
      period: span,
      after: span,
      takes: span,
      mass: number('a mass in kilograms greater than zero', (x) => x > 0),
      fallback: share,
      escape: share,
      core: share,
    }),
    (spray, given) => {
      const sideways = (a: Pair, b: Pair) => Math.abs(dot(directionOf(a), directionOf(b))) < 1e-6;
      if (!sideways(spray.from, spray.pole) || !sideways(spray.to, spray.axis)) {
        return refuse(
          given,
          'Give a pole perpendicular to the launch direction and an axis perpendicular to the arrival direction.',
        );
      }
      const mu = ((2 * Math.PI) / inSeconds(spray.period)) ** 2 * (spray.distance ** 2 * spray.distance);
      if (!(mu > 0 && Number.isFinite(mu))) {
        return refuse(
          given,
          'Give an orbital distance and period that yield a finite positive gravitational parameter.',
        );
      }
      if (spray.fallback + spray.escape >= 1 || spray.core >= 1) {
        return refuse(
          given,
          'Leave material for the orbiting stream after the return, the escape and the first core.',
        );
      }
      return spray;
    },
  );
}
