import { cross, directionOf, dot } from '../../contract/directions.ts';
import type { Ejecta } from '../../contract/ejecta.ts';
import { addSpan, compareDates, type ExactDate, inSeconds, spanBetween } from '../../contract/time/dates.ts';
import type { EjectaSeen, Knot } from '../plan/ejecta.ts';
import { seenAxes } from './layers.ts';
import type { Here } from './round.ts';
import { type Halves, inShares, isInPicture } from './shares.ts';
import type { Stand } from './stand.ts';
import { eachInto, lengthOf, minus, outOf, plain, plus, times, type Vector } from './vectors.ts';
import { softly } from './widths.ts';

const TAU = 2 * Math.PI;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const ease = (x: number) => softly(Math.max(0, Math.min(1, x)));
const unit = (v: Vector) => times(1 / lengthOf(v), v);
const blend = (a: Vector, b: Vector, t: number) => plus(a, times(t, minus(b, a)));

/** The core grows linearly in radius just like the collecting body's first phase.
 * This ledger only covers the material thrown out. The glowing tracers have no extra mass. */
function collectedAt(spray: Ejecta, seconds: number) {
  const share = Math.max(0, Math.min(1, (seconds - inSeconds(spray.after)) / inSeconds(spray.takes)));
  const radius = Math.cbrt(spray.core);
  return seconds < inSeconds(spray.after) ? 0 : (radius + (1 - radius) * share) ** 3;
}

/**
 * A finite family of transfers, evaluated in the inertial frame of the host.
 * Before contact the other ball owns the incoming material. At contact all paths
 * start at the same point. After collection the orbiting body owns its light.
 */
export function transferAt(spray: Ejecta, radius: number, age: number, emit: (knot: Knot) => void) {
  const { seed, distance, mass } = spray;
  const after = inSeconds(spray.after);
  const period = inSeconds(spray.period);
  const omega = TAU / period;
  const mu = omega ** 2 * (distance ** 2 * distance);
  const end = after + inSeconds(spray.takes);
  const balance = mass * (1 - spray.fallback - spray.escape);
  const held = balance * collectedAt(spray, age);
  const released = age >= 0;
  const returned = mass * spray.fallback;
  let landed = 0;
  const from = directionOf(spray.from);
  const side = unit(cross(directionOf(spray.pole), from));
  const up = cross(from, side);
  const to = directionOf(spray.to);
  const axis = directionOf(spray.axis);
  const along = unit(cross(axis, to));
  const draw = (
    id: number,
    branch: Knot['branch'],
    at: Vector,
    spread: number,
    heat: number,
    strength: number,
  ) => {
    if (released && age < end && strength > 0 && spread > 0) {
      emit({ seed: (seed + id) % 16777216, branch, at, spread: spread * radius, heat, strength });
    }
  };
  const t = age / period;
  // Spread 24 patches over the curved contact zone. The prograde side
  // travels further. Eight more wisps follow the escaping fan below.
  if (released && t < 0.28) {
    const open = ease(31 * t);
    const shock = Math.exp(-24 * t) * ease((2 * (end - age)) / period) * ease((0.28 - t) * 18);
    for (let i = 0; i < 24; i++) {
      const u = (i + 0.5) / 24;
      const angle = i * GOLDEN_ANGLE;
      const across = Math.cos(angle);
      const rise = Math.sin(angle);
      const reach = Math.sqrt(u) * (0.38 + 0.44 * open) * (1 + 0.47 * across + 0.23 * rise);
      const tangent = plus(times(across, side), times(rise, up));
      const centre = plus(times(0.98 - 0.23 * reach * reach, from), times(reach, tangent));
      const vent = plus(centre, times(0.32 * open * u, side));
      const flare = (0.91 - 0.64 * u) * (0.85 + 0.34 * across);
      draw(
        192 + i,
        'contact',
        times(radius, vent),
        (0.15 + 0.115 * u) * (1 + 0.28 * open),
        0.94 + 0.35 * shock - 0.59 * u,
        flare * shock,
      );
    }
  }

  // Return paths are finite arcs of ellipses. Launch slightly past periapsis.
  // Stop each at its next surface crossing, including when reading time backwards.
  const count = 112;
  for (let i = 0; i < count && released && returned > 0; i++) {
    const u = (i + 0.5) / count;
    const pericentre = radius * (0.23 + 0.57 * u);
    const apocentre = radius * (1.22 + 2.85 * u ** 2);
    const a = (pericentre + apocentre) / 2;
    const e = 1 - pericentre / a;
    const first = Math.acos((1 - radius / a) / e);
    const startMean = first - e * Math.sin(first);
    const m = startMean + age * Math.sqrt(mu / a ** 3);
    if (m >= TAU - startMean) {
      landed += returned / count;
      continue;
    }
    let E = m;
    for (let j = 0; j < 6; j++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    const minor = Math.sqrt(1 - e * e);
    const x = a * (Math.cos(E) - e);
    const y = a * minor * Math.sin(E);
    const c = (a * (Math.cos(first) - e)) / radius;
    const s = (a * minor * Math.sin(first)) / radius;
    const v = Math.sin(18 * u) * 0.17;
    const tangent = plus(times(Math.cos(v), side), times(Math.sin(v), up));
    const at = plus(times(x * c + y * s, from), times(y * c - x * s, tangent));
    const size = 0.1 + 0.16 * ease(t * 18);
    draw(
      1 + i,
      'return',
      at,
      size,
      0.25 + 0.65 * Math.exp(-4 * t),
      0.45 * ease(t * 200) * ease((TAU - startMean - m) * 6),
    );
  }

  // An unbound fan on hyperbolic orbits with the same focus. A positive excess
  // speed separates these tracers from the mantle and the collecting arm.
  if (released && t < 0.7 && spray.escape > 0) {
    const open = ease(38 * t);
    const shoulder = plus(times(radius, from), times(radius * 0.72 * open, side));
    const vapour = 0.22 * ease(135 * t) * ease((0.12 - t) * 13);
    const glow = ease(t * 250) * Math.exp(-6 * t) * ease(10 * (0.7 - t));
    for (let i = 0; i < 56; i++) {
      const u = (i + 0.5) / 56;
      const e = 1.04 + 0.42 * u;
      const a = (radius * (0.53 + 0.47 * u)) / (e - 1);
      const first = Math.acosh((1 + radius / a) / e);
      const mean = age * Math.sqrt(mu / a ** 3) + e * Math.sinh(first) - first;
      let h = Math.asinh(mean / e) + 0.9;
      for (let j = 0; j < 7; j++) h -= (e * Math.sinh(h) - h - mean) / (e * Math.cosh(h) - 1);
      const lean = 0.16 * (u - 0.5) + 0.009 * Math.sin(63 * u);
      const tangent = plus(times(Math.cos(lean), side), times(Math.sin(lean), up));
      const minor = Math.sqrt(e * e - 1);
      const c = (a * (e - Math.cosh(first))) / radius;
      const s = (a * minor * Math.sinh(first)) / radius;
      const x = a * (e - Math.cosh(h));
      const y = a * minor * Math.sinh(h);
      const at = plus(times(x * c + y * s, from), times(y * c - x * s, tangent));
      // Luminous vapour joins the shearing limb to the fan. It has no
      // separate mass and leaves the free paths alone.
      if (vapour > 0 && i % 7 === 0) {
        const wisp = blend(shoulder, at, 0.12 + 0.86 * u);
        draw(216 + i / 7, 'contact', wisp, 0.11 + 0.22 * open, 0.93 - 0.22 * u, vapour * (1 - 0.5 * u));
      }
      draw(128 + i, 'escape', at, 0.09 + t, 0.65, (0.06 + 0.34 * u) * glow);
    }
  }

  // The orbiting arm is a prescribed dissipative stream. Wind it forward from
  // contact, then match the phase AND speed of the receiver at capture.
  if (released && age < end) {
    const initial = Math.atan2(dot(from, along), dot(from, to));
    const extra = ((((-omega * after - initial) % TAU) + TAU) % TAU) + TAU;
    const s = Math.min(1, age / after);
    const angle = omega * (age - after) - extra * (1 - s) ** 6;
    const rise = 1 - (1 - s) ** 4;
    const centre = radius + (distance - radius) * rise;
    const waiting = 1 - held / balance;
    const width = ease(8 * t);
    for (let i = 0; i < 160; i++) {
      const u = i / 159;
      const lag = u ** 2 * width * waiting;
      const phase = angle - 2.35 * lag;
      const radial = plus(times(Math.cos(phase), to), times(Math.sin(phase), along));
      const normal = 0.34 * Math.sqrt(u) * Math.sin(19 * u + angle) * width * waiting;
      const at = plus(times(centre - distance * 0.25 * lag, radial), times(radius * normal, axis));
      const knot = blend(times(radius, from), at, ease(70 * t));
      const spread = (0.09 + (0.26 - 0.076 * u) * width) * Math.sqrt(waiting);
      const clumps = 0.86 + 0.2 * Math.sin(59 * u) + 0.14 * Math.sin(113 * u);
      const light = ease(95 * t) * waiting * (0.1 + 0.48 * width) * clumps;
      draw(
        256 + i,
        'orbit',
        knot,
        spread,
        0.38 + 0.36 * Math.exp(-2.7 * t) + 0.17 * (1 - u) + 0.09 * Math.sin(44 * u),
        light,
      );
    }
  }
  return {
    incoming: released ? 0 : mass,
    returning: released ? Math.max(0, returned - landed) : 0,
    landed,
    escaping: released ? mass * spray.escape : 0,
    orbiting: released ? balance - held : 0,
    collected: held,
  };
}

/** Resolve the half-open intervals before converting to seconds. A representable
 * tick either side of collection can round to the same floating-point age. */
export function ageOfTransfer(spray: Ejecta, start: ExactDate, date: ExactDate) {
  const birth = addSpan(start, spray.after);
  if (compareDates(date, start) < 0 || compareDates(date, addSpan(birth, spray.takes)) >= 0) return;
  const age = inSeconds(spanBetween(start, date));
  const after = inSeconds(spray.after);
  if (compareDates(date, birth) < 0) return Math.min(age, after * (1 - Number.EPSILON));
  return Math.max(age, after);
}

/** Cull the whole event before sampling, then keep only knots in view. The
 * observer can turn or centre on the receiver with the source off screen. */
export function ejectaIn(
  here: readonly Here[],
  { width, perspective, eye }: Stand,
  date: ExactDate,
  halves: Halves,
): EjectaSeen[] {
  const all: EjectaSeen[] = [];
  for (const body of here) {
    const phase = body.ball?.phase;
    if (!phase?.ejecta || !phase.date || perspective <= 0 || body.out <= 0) continue;
    const spray = phase.ejecta;
    const age = ageOfTransfer(spray, phase.date.date, date);
    if (age === undefined) continue;
    const at = inShares(body.at, width);
    const wide = 1 - perspective * at[2];
    const visible = ease((spray.distance / width / Math.max(1e-6, wide) - 0.003) / 0.009);
    if (visible === 0) continue;
    const range = Math.max(spray.distance * 3, phase.radius * 48);
    if (!isInPicture(at, range / width, halves, perspective)) continue;
    const axes = eachInto(eye, body.fixed.axes);
    const knots: Knot[] = [];
    const phases = body.outside.body?.phases;
    const radius = phases?.[phases.indexOf(phase) - 1]?.radius ?? phase.radius;
    transferAt(spray, radius, age, (knot) => {
      const centre = plain(plus(at, inShares(outOf(axes, knot.at), width)));
      const spread = knot.spread / width;
      if (!isInPicture(centre, spread * 2, halves, perspective)) return;
      const strength = knot.strength * body.out * visible;
      if (strength > 1 / 65536) knots.push({ ...knot, at: centre, spread, strength });
    });
    if (knots.length > 0) all.push({ of: body.outside.id, axes: seenAxes(axes), knots });
  }
  return all;
}
