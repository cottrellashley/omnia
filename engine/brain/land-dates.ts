import { directionOf } from '../../contract/directions.ts';
import type { GroundOutside, Outside } from '../../contract/outside.ts';
import { NO_PLATE, type Place } from '../../contract/places.ts';
import {
  compareDates,
  type ExactDate,
  inSeconds,
  rightBefore,
  spanBetween,
} from '../../contract/time/dates.ts';
import { isThere, type Life } from '../../contract/time/life.ts';
import { dateOfYear } from '../../contract/time/years.ts';
import type { Known } from '../plan/known.ts';
import { ballAt } from './balls.ts';
import { placeIn, tileUnder } from './tiles.ts';
import { lengthOf, minus, type Vector } from './vectors.ts';
import { softly } from './widths.ts';

/** An inset that says nothing about the next date refines its predecessor over one annual observation interval. */
const YEAR = inSeconds(spanBetween(dateOfYear(0, 0), dateOfYear(1, 0)));

interface Survey {
  readonly outside: Outside;
  readonly ground: GroundOutside;
  readonly place: Extract<Place, { readonly ground: unknown }>;
}

/** The same ground measured at a neighbouring date, and its share of the physical height. */
export interface SurveyBeside extends Survey {
  readonly date: ExactDate;
  readonly share: number;
  /** True if this measurement precedes the current one. */
  readonly earlier: boolean;
  /** A new inset refines just the terrain. Its inventory of buildings and materials is independent. */
  readonly heightsOnly?: true;
}

export interface DatedSurvey extends Survey {
  readonly beside?: SurveyBeside;
}

/**
 * The life of each survey owns its whole interval, even at speed. It is the heights that change between observations,
 * never the opacity of the ground. Over a shared boundary the shorter interval sets the length of the change. Thus
 * each observation is reached in full by its midpoint and no three contribute at once.
 *
 * Two surveys of the same area can share both terrain and cover. A smaller inset can inherit the preceding terrain,
 * only inside the inset and from its start onwards. No city measurements leak backwards into the wider region.
 */
export function surveyAt(known: Known, outside: Outside, date: ExactDate): DatedSurvey | undefined {
  const { ground, place, parent } = outside;
  if (!ground || !place || !('ground' in place)) return undefined;
  const life = ground.life ?? outside.life;
  if (!isThere(date, life)) return undefined;
  const current = { outside, ground, place };
  const body = parent && ground.heights ? known.outside(parent) : undefined;
  if (!body?.inside || !ground.heights) return current;
  const inside = body.inside;
  for (const { outside: other } of known.children(inside) ?? []) {
    const { ground: next, place: where } = other;
    if (other === outside || !next?.heights || !where || !('ground' in where)) continue;
    if (next.name !== ground.name || next.heading !== ground.heading || next.across < ground.across) continue;
    if ((where.plate ?? NO_PLATE) !== (place.plate ?? NO_PLATE)) continue;

    const when = next.life ?? other.life;
    const boundary =
      life.end && compareDates(life.end.date, when.start.date) === 0
        ? { date: when.start.date, at: when.start.date }
        : when.end && compareDates(life.start.date, when.end.date) === 0
          ? { date: rightBefore(when.end.date), at: when.end.date }
          : undefined;
    if (!boundary) continue;
    const earlier = compareDates(boundary.date, date) < 0;
    const inset = next.across > ground.across;
    if (inset) {
      if (!earlier) continue;
      const ball = ballAt(body, date);
      const distance = lengthOf(minus(directionOf(place.ground), directionOf(where.ground)));
      if (!ball || distance * ball.radius > (next.across - ground.across) / 2) continue;
    } else if (where.ground[0] !== place.ground[0] || where.ground[1] !== place.ground[1]) continue;
    const duration = Math.min(secondsIn(life), secondsIn(when), inset ? 2 * YEAR : Number.POSITIVE_INFINITY);
    const away = Math.abs(inSeconds(spanBetween(boundary.at, date)));
    if (away * 2 >= duration) continue;
    const share = softly((inset ? 2 : 1) * (0.5 - away / duration));
    // Ray intersections, clip planes and page selection must include both surveys even when only one page is here.
    const a = ground.heights;
    const b = next.heights;
    const heights = {
      lowest: Math.min(a.lowest, b.lowest),
      highest: Math.max(a.highest, b.highest),
      coarsest: Math.min(a.coarsest, b.coarsest),
      finest: Math.max(a.finest, b.finest),
    };
    return {
      ...current,
      ground: { ...ground, highest: Math.max(ground.highest, next.highest), heights },
      beside: {
        outside: other,
        ground: next,
        place: where,
        date: boundary.date,
        share,
        earlier,
        ...(inset && { heightsOnly: true }),
      },
    };
  }
  return current;
}

export function secondsIn({ start, end }: Life): number {
  return end ? inSeconds(spanBetween(start.date, end.date)) : Number.POSITIVE_INFINITY;
}

/**
 * A categorical material cannot be half ice and half soil. Let a front cross the footprint during the change, instead
 * of changing every point at midnight. These waves are a reconstruction between snapshots, not a surveyed margin.
 * The phase is anchored in the same metre coordinates (period 98,304 m) as the ground patterns in cover.wgsl.
 */
export function besideAt({ share, earlier }: SurveyBeside, point: Vector, radius: number): boolean {
  const at = placeIn(tileUnder(0, point), point);
  if (!at) return false;
  const scale = (Math.PI / 2) * radius * ((2 * Math.PI) / 12288);
  const x = (at[0] - 0.5) * scale;
  const y = (at[1] - 0.5) * scale;
  const front =
    0.5 + 0.26 * Math.sin(x + y) + 0.14 * Math.cos(4 * (y - 3 * x)) + 0.07 * Math.cos(12 * (y - 3 * x));
  return earlier ? front >= 1 - share : front < share;
}
