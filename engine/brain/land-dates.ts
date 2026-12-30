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
  /** Part of a series, including dates when this measurement alone suffices. */
  readonly continuous?: true;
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
  let current: DatedSurvey = { outside, ground, place };
  const body = parent && ground.heights ? known.outside(parent) : undefined;
  if (!body?.inside || !ground.heights) return current;
  const inside = body.inside;
  for (const { outside: other } of known.children(inside) ?? []) {
    const { ground: next, place: where } = other;
    if (other === outside || !next?.heights || !where || !('ground' in where)) continue;
    if (next.name !== ground.name || next.heading !== ground.heading) continue;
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
    const inset = next.across !== ground.across;
    if (inset) {
      if (earlier !== next.across > ground.across) continue;
      const ball = ballAt(body, date);
      const distance = lengthOf(minus(directionOf(place.ground), directionOf(where.ground)));
      if (!ball || distance * ball.radius > Math.abs(next.across - ground.across) / 2) continue;
    } else if (where.ground[0] !== place.ground[0] || where.ground[1] !== place.ground[1]) continue;
    current = { ...current, continuous: true };
    // An upcoming inset keeps the outgoing survey present, but only
    // starts refining it once the inset itself exists.
    if (inset && !earlier) continue;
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
 * A categorical material cannot be half ice and half soil. Reconstruct an irregular moving margin anchored in the
 * same metre coordinates as the ground patterns in cover.wgsl. The mask is illustrative between observations.
 * Rotating the grid each octave avoids straight stripes. A repeat of 64 cells spans the 98,304 m cover pattern.
 */
export function besideAt({ share, earlier }: SurveyBeside, point: Vector, radius: number): boolean {
  const at = placeIn(tileUnder(0, point), point);
  if (!at) return false;
  const scale = ((Math.PI / 2) * radius) / 1536;
  let x = (at[0] - 0.5) * scale;
  let y = (at[1] - 0.5) * scale;
  let front = 0.5;
  let strength = 0.625;
  for (let octave = 0; octave < 6; octave += 1) {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = softly(x - i);
    const v = softly(y - j);
    const row = (k: number) => (1 - u) * sample(i, k) + u * sample(i + 1, k);
    front += strength * (0.5 - ((1 - v) * row(j) + v * row(j + 1)));
    [x, y] = [2 * x - y, x + 2 * y];
    strength *= 0.58;
  }
  const edge = Math.min(0.97, Math.max(0.03, front));
  return earlier ? edge >= 1 - share : edge < share;
}

function sample(x: number, y: number): number {
  let h = Math.imul(x & 63, 1664525) + Math.imul(y & 63, 1013904223);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
