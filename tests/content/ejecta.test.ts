import { expect, test } from 'vitest';
import { cross, directionOf } from '../../contract/directions.ts';
import { addSpan, type ExactDate, rightBefore, spanOf, spanOfSteps } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import { ageOfTransfer, transferAt } from '../../engine/brain/ejecta.ts';
import { fixedAlong, fromParent } from '../../engine/brain/fixed.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { atRest } from '../../engine/brain/rounds.ts';
import { wayTo } from '../../engine/brain/tree.ts';
import { lengthOf, minus } from '../../engine/brain/vectors.ts';
import type { Knot } from '../../engine/plan/ejecta.ts';
import { sightOf } from '../../engine/plan/eye.ts';
import { SystemNumbers } from '../../engine/stages/system/numbers.ts';
import { blockOf, knownIn } from '../brain/known.ts';
import { WINDOW } from '../brain/views.ts';
import { ballAt } from '../oracles/ground.ts';
import { axesOf, cosmos, dateOf, dotOf, inCosmos, inSolarSystem, seen } from './sky.ts';

const earth = inCosmos('earth');
const moon = inCosmos('moon');
const start = dateOf('-4519000000-06-01 11:22');
const tick = spanOfSteps(1n);
const offset = (seconds: number) => addSpan(start, spanOf(BigInt(Math.round(seconds * 1e9))));
const known = knownIn(blockOf({ ...cosmos, materials: [] }));
function view(date: ExactDate, stars: readonly [number, number] = [0, 90], width = 72_000_000) {
  return planOf(
    known,
    { ...cosmos.release.firstView, chosen: earth, date, width, angles: { stars }, pace: STILL },
    WINDOW,
  );
}
const body = cosmos.parts.find((part) => part.of === earth && part.kind === 'body');
const recipe = body?.kind === 'body' && body.phases.find((p) => p.ejecta)?.ejecta;
if (!recipe) throw new Error('Missing launch.');
const radius = ballAt(cosmos, earth, start)?.radius ?? 0;
const spray = recipe;
function ejecta(age: number) {
  const knots: Knot[] = [];
  const ledger = transferAt(spray, radius, age, (knot) => knots.push(knot));
  return { ledger, knots };
}

test('at contact the surfaces meet on the release clock with a grazing inbound velocity', () => {
  const approach = (seconds: number) => seen('earth', 'theia', offset(seconds));
  const before = approach(-1);
  const contact = approach(0);
  const size = radius + (ballAt(cosmos, inCosmos('theia'), start)?.radius ?? 0);
  expect(contact.distance).toBeCloseTo(size, 1);
  expect(before.distance).toBeGreaterThan(size);
  expect(approach(1).distance).toBeLessThan(size);
  const velocity = contact.out.map(
    (part, i) => part * contact.distance - (before.out[i] ?? 0) * before.distance,
  );
  expect(Math.hypot(...velocity)).toBeCloseTo(10021, -2);
  expect((before.distance - contact.distance) / Math.hypot(...velocity)).toBeCloseTo(Math.SQRT1_2, 2);
  const axes = axesOf(earth).map(inSolarSystem);
  expect(axes.map((a) => dotOf(contact.out, a))).toEqual(
    directionOf(spray.from).map((n) => expect.closeTo(n, 7)),
  );
  const arriving = seen('earth', 'moon', offset(52680));
  expect(axes.map((a) => dotOf(arriving.out, a))).toEqual(
    directionOf(spray.to).map((n) => expect.closeTo(n, 7)),
  );
  expect(arriving.distance).toBeCloseTo(spray.distance, 2);
});

test('241 distinct positions across contact agree exactly when visited in reverse', () => {
  const samples = Array.from({ length: 241 }, (_, i) => offset((i - 120) / 60));
  const position = (name: string) => {
    const way = wayTo(known, inCosmos(name));
    const fixed = way && fixedAlong(way).at(-1);
    const thing = way?.at(-1);
    if (!fixed || !thing) throw new Error('Missing relative position.');
    return (date: ExactDate) => fromParent(thing, fixed, atRest(date));
  };
  const first = position('earth');
  const second = position('theia');
  const at = (date: ExactDate) => lengthOf(minus(first(date), second(date)));
  for (const sample of samples) {
    expect(at(sample)).toBeCloseTo(seen('earth', 'theia', sample).distance, 1);
  }
  const forward = samples.map(at);
  expect(new Set(forward).size).toBe(samples.length);
  expect(samples.reverse().map(at).reverse()).toEqual(forward);
});

test('tracers have stable addresses, return, escape or gather on the existing Moon', () => {
  for (const seconds of [-1, 0, 1, 1200, 7200, 21600, 52680, 66000, 81480, 108000]) {
    const { ledger, knots } = ejecta(seconds);
    const total = Object.values(ledger).reduce((a, b) => a + b, 0);
    expect(total / spray.mass).toBeCloseTo(1, 12);
    expect(new Set(knots.map((k) => k.seed)).size).toBe(knots.length);
    expect(knots.every((k) => k.at.every(Number.isFinite))).toBe(true);
    const lunar = ballAt(cosmos, moon, offset(seconds));
    const fraction = ((lunar?.radius ?? 0) / 1737400) ** 3;
    expect(ledger.collected / (spray.mass * 0.7)).toBeCloseTo(fraction, 10);
  }
  const at = ejecta(1200);
  expect(new Set(at.knots.map((k) => k.branch))).toEqual(new Set(['contact', 'return', 'escape', 'orbit']));
  expect(ejecta(21600).ledger.landed).toBeGreaterThan(0);
  expect(ejecta(108000).knots).toHaveLength(0);
  expect(ejecta(1200)).toEqual(at);
});

test('the live plan places hot material in three dimensions and clears it on a rewind', () => {
  expect(view(rightBefore(start)).ejecta).toBeUndefined();
  expect(view(start).ejecta?.[0]?.knots[0]?.branch).toBe('contact');
  expect(view(addSpan(start, tick)).ejecta?.[0]?.knots.length).toBeGreaterThan(0);
  const date = offset(1200);
  const above = view(date);
  const side = view(date, [90, 0]);
  expect(above.ejecta?.[0]?.of).toBe(earth);
  expect(above.ejecta).not.toEqual(side.ejecta);
  const numbers = new SystemNumbers();
  numbers.take(above, sightOf(above, [1280, 800]));
  expect(numbers.ejecta.count).toBeGreaterThan(50);
  expect(numbers.ejecta.written.every(Number.isFinite)).toBe(true);
  const distant = view(date, [90, 0], 1e13);
  numbers.take(distant, sightOf(distant, [1280, 800]));
  expect(numbers.ejecta.count).toBe(0);
  expect(view(offset(108000)).ejecta).toBeUndefined();
  expect(view(date).ejecta).toEqual(above.ejecta);
});

test('the orbital head joins the real satellite and every free path keeps its energy and angular momentum', () => {
  function knotAt(seconds: number, branch: Knot['branch']) {
    const knot = ejecta(seconds).knots.find((item) => item.branch === branch);
    if (!knot) throw new Error('No tracer on this path.');
    return knot.at;
  }
  const mu = ((Math.PI * 2) / (10.2232 * 3600)) ** 2 * spray.distance ** 3;
  function orbitAt(seconds: number, branch: Knot['branch']) {
    const p = knotAt(seconds, branch);
    const v = minus(knotAt(seconds + 0.5, branch), knotAt(seconds - 0.5, branch));
    return { energy: lengthOf(v) ** 2 / 2 - mu / lengthOf(p), moment: lengthOf(cross(p, v)) };
  }
  for (const branch of ['return', 'escape'] as const) {
    const early = orbitAt(300, branch);
    const later = orbitAt(1200, branch);
    expect(early.energy / later.energy).toBeCloseTo(1, 4);
    expect(early.moment / later.moment).toBeCloseTo(1, 4);
    expect(early.energy > 0).toBe(branch === 'escape');
  }
  // The stream matches the initial circular orbit. The solid then recedes
  // on its own tidal keys while the last material gathers over eight hours.
  for (let elapsed = 0; elapsed <= 28800; elapsed += 600) {
    const seconds = 52680 + Math.min(28799, elapsed);
    const lunar = seen('earth', 'moon', offset(seconds));
    const point = knotAt(seconds, 'orbit');
    const error = axesOf(earth)
      .map(inSolarSystem)
      .map((axis, i) => dotOf(lunar.out, axis) * lunar.distance - (point[i] ?? 0));
    expect(Math.hypot(...error)).toBeLessThan(elapsed === 0 ? 0.05 : 3);
  }
});

test('the native deaths, birth and transfer endpoints follow the finest release tick', () => {
  const merger = offset(2280),
    birth = offset(52680),
    done = offset(81480);
  const theia = inCosmos('theia');
  for (const [id, date, alive] of [
    [theia, merger, false],
    [moon, birth, true],
  ] as const) {
    expect(Boolean(ballAt(cosmos, id, rightBefore(date)))).toBe(!alive);
    expect(Boolean(ballAt(cosmos, id, date))).toBe(alive);
    expect(Boolean(ballAt(cosmos, id, addSpan(date, tick)))).toBe(alive);
  }
  const age = (date: ExactDate) => ageOfTransfer(spray, start, date);
  expect(age(rightBefore(start))).toBeUndefined();
  expect(age(start)).toBe(0);
  expect(age(rightBefore(birth))).toBeLessThan(52680);
  expect(age(birth)).toBe(52680);
  expect(age(rightBefore(done))).toBeDefined();
  expect(age(done)).toBeUndefined();
  expect(age(addSpan(done, tick))).toBeUndefined();
});
