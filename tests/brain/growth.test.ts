import { describe, expect, test } from 'vitest';
import type { Grows, Growth } from '../../contract/growth.ts';
import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { whatExists } from '../oracles/exists.ts';
import { furthestByShare, largestSize, sizeAt } from '../oracles/growth.ts';
import { gone, middleIn, pictureOf, seenAt } from '../oracles/picture.ts';
import { lengthOf, middleOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { isBefore } from '../oracles/time.ts';
import { subtract } from '../oracles/vectors.ts';
import { filesOf, type TinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/* What a thing that grows changes in a picture, and what it leaves alone. */

/** What a picture may be off by, in widths of it, from what is rounded off. It is far less than a pixel. */
const HAIR = limits.pictures.pin.atMostPixels / 720 / 1000;

/** The root of each tiny world, and a ground in it with a plate. */
const WHERE: Readonly<Record<TinyWorld, { readonly root: Id; readonly globe: Id; readonly plate: string }>> =
  {
    one: { root: 'block:one/all', globe: 'block:one/home', plate: 'north' },
    two: { root: 'block:two/παν', globe: 'block:two/सूखा', plate: 'крыша' },
  };

/**
 * A tiny world with more in it that grows, one way or another, and with things that lie at shares of that. A swarm draws
 * together until it is a hundred million times smaller. A cloud and a flock lie in it, and a village on the ground.
 */
function growing(name: TinyWorld): World {
  const { root, globe, plate } = WHERE[name];
  const own = (id: string) => `block:${name}/${id}`;
  const thing = (id: string, start: number, parent: Id, ...rest: readonly string[]) => `
thing: ${own(id)}
names: [{ name: ${id}, language: en }]
life: { start: ${start} }
parent: ${parent}
${rest.join('\n')}
rank: 30
evidence: [{ source: block:${name}/made-up, sure: made up }]
`;
  const reach = (grows: string, ...sizes: readonly string[]) => {
    return `reach: { grows: ${grows}, sizes: [${sizes.map((size) => `{ ${size} }`).join(', ')}] }`;
  };
  const text = [
    thing(
      'swarm',
      -8000000000,
      root,
      'place: { share: [-0.3, 0.2, 0.1] }',
      'frame: { lean: { by: 40, toward: 70 } }',
      reach(
        'evenly',
        'metres: 1e17, grows: by doubling',
        'date: -1000000000, metres: 3e20',
        'date: 500, metres: 3e12',
      ),
    ),
    thing('edge', -7000000000, own('swarm'), 'place: { share: [0.6, 0, -0.8] }'),
    thing(
      'cloud',
      -6000000000,
      own('swarm'),
      'place: { share: [0, 0.5, 0.5] }',
      'frame: { lean: { by: 130, toward: -15 } }',
      reach('in steps', 'metres: 4e11', 'date: -2000000, metres: 9e13', 'date: 800, metres: 5e10'),
    ),
    thing('speck', -5000000000, own('cloud'), 'place: { share: [-0.2, -0.9, 0.1] }'),
    thing(
      'flock',
      -3000000000,
      own('swarm'),
      'place: { share: [0.1, -0.1, 0] }',
      reach('with its age', 'date: -2999999999, metres: 5', 'date: 1000, metres: 7e11'),
    ),
    thing('bird', -2000000000, own('flock'), 'place: { share: [0.3, 0.3, 0.3] }'),
    thing(
      'village',
      300,
      globe,
      `place: { ground: [12, 30], plate: ${plate} }`,
      reach('with its age', 'date: 310, metres: 40', 'date: 900, metres: 6000'),
    ),
    thing('mill', 700, own('village'), `place: { ground: [12.01, 30.02], height: 12, plate: ${plate} }`),
  ].join('---');
  return worldIn([...filesOf(name), { path: 'growing.yaml', text }]);
}

/** How something goes on at a date to the next of its sizes. */
function growsOn({ grows, sizes }: Growth, date: ExactDate): Grows | undefined {
  const last = sizes.findLast((size) => size.date && !isBefore(date, size.date.date));
  return (last ?? sizes[0])?.grows ?? grows;
}

describe.for(WORLDS)('tiny world %s with more that grows', { timeout: 60_000 }, (name) => {
  const world = growing(name);
  const known = knownIn(blockOf(world));
  const { root, globe } = WHERE[name];
  const inIt = (id: string): Id => `block:${name}/${id}`;
  const ours = ['swarm', 'edge', 'cloud', 'speck', 'flock', 'bird', 'village', 'mill'].map(inIt);

  /** Any view of a thing that a click left nothing over in. */
  function plainView(lots: Lots, chosen: Id): View {
    const { away: _a, kept: _k, ...view } = lots.viewOf(chosen);
    return view;
  }

  /** A date on which something is there, often close to where something changes. */
  function dateOf(lots: Lots, id: Id): ExactDate {
    for (;;) {
      const date = lots.date(id);
      if (whatExists(world, date).things.includes(id)) return date;
    }
  }

  test('everything is as large as the oracle says on any date, and lies where the oracle has it', () => {
    const lots = lotsOf(world, 61n);
    const count = { evenly: 0, 'by doubling': 0, 'with its age': 0, 'in steps': 0, 'at a share': 0 };
    for (let at = 0; at < 1500; at += 1) {
      const view = plainView(lots, lots.oneOf(ours));
      const { date } = view;
      const words = JSON.stringify(view);
      const picture = pictureOf(world, view);
      const { width } = picture;
      for (const { thing: id, at, radius } of planOf(known, view, WINDOW).things) {
        const { place, reach } = world.things.find((thing) => thing.id === id) ?? {};
        const exact = seenAt(picture, middleIn(world, view, id));
        const off = Math.hypot(...at.map((share, on) => share - (exact[on] ?? 0)));
        expect(off, `${id} in ${words}`).toBeLessThan(HAIR + Math.hypot(...exact) * 1e-9);
        if (place && 'share' in place) count['at a share'] += 1;
        const grows = reach && growsOn(reach, date);
        if (!grows) continue;
        count[grows] += 1;
        const size = toNumber(sizeAt(world, id, date));
        expect((radius * width) / size, `${id} in ${words}`).toBeCloseTo(1, 12);
      }
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(100);
  });

  test('how far the picture has come to a thing follows from the width, and not from how large all is by then', () => {
    const lots = lotsOf(world, 62n);
    const { fromTimes, toTimes } = limits.pictures.wayIn;
    const inRoot = world.things.filter(({ id, parent }) => parent === root && furthestByShare(world, id) > 0);
    let onTheWay = 0;
    for (let at = 0; at < 300; at += 1) {
      const { id } = lots.oneOf(inRoot);
      const doublings = lots.between(Math.log2(toTimes) - 1, Math.log2(fromTimes) + 1);
      const view = { ...plainView(lots, id), width: furthestByShare(world, id) * 2 ** doublings };
      const [one, other] = [0, 1].map(() => {
        const date = dateOf(lots, id);
        const { chosen, eye } = planOf(known, { ...view, date }, WINDOW);
        const away = subtract(middleOf(world, id, date), middleOf(world, root, date));
        const left = (Math.hypot(...(chosen.at ?? [])) * view.width) / toNumber(lengthOf(away));
        return { left, eye };
      }) as [{ left: number; eye: Plan['eye'] }, { left: number; eye: Plan['eye'] }];
      expect(one.left, JSON.stringify(view)).toBeCloseTo(other.left, 9);
      expect(one.eye).toEqual(other.eye);
      if (one.left > 0 && one.left < 1) onTheWay += 1;
    }
    expect(onTheWay).toBeGreaterThan(150);
  });

  test('a village is drawn on its globe, and what stands in it comes out of its mark', () => {
    const lots = lotsOf(world, 63n);
    const [village, mill] = [inIt('village'), inIt('mill')];
    const starts = limits.pictures.groundJoin.atRadii * largestSize(world, village);
    // So wide is the picture that a flight to the village ends with.
    const filled = (2 * largestSize(world, village)) / (limits.pictures.arrival.percentOfPicture / 100);
    let between = 0;
    for (let at = 0; at < 200; at += 1) {
      const width = lots.isSo(4) ? filled * lots.between(0.4, 1.1) : starts * 2 ** lots.between(-9, 2);
      const over = { pin: { follows: 'body' }, date: dateOf(lots, mill), width } as const;
      const { centre, things } = planOf(known, { ...plainView(lots, mill), ...over }, WINDOW);
      // The village has no ground of its own. So the globe draws the middle of the picture also where that lies in it.
      expect(centre).toEqual({ thing: globe, stage: 'surface' });
      const sign = things.find(({ thing }) => thing === village)?.sign ?? 0;
      const strength = things.find(({ thing }) => thing === mill)?.strength ?? 0;
      // The one stands until the picture lies in the village. By then the other has come out.
      expect(sign).toBeCloseTo(1 - gone(width, filled, filled / 2), 9);
      expect([strength > 0, strength === 1]).toEqual([width < starts, width <= starts / 2]);
      if (sign > 0 && sign < 1) between += 1;
    }
    expect(between).toBeGreaterThan(10);
  });
});
