import { expect, test } from 'vitest';
import { sineAndCosine } from '../../contract/angles.ts';
import { type Block, type Look, type Skyline, skylinesOf } from '../../cook/ground/skyline.ts';
import type { Top } from '../../cook/ground/standing.ts';
import { randomWholes } from '../random.ts';

/* What stands along a way, held against asking every block and every place where one of its tops goes under another. */

const [NEAREST, FURTHEST] = [0.05, 150];

test('a way over the ground meets the same as one that asks every block', () => {
  const whole = randomWholes(167n);
  let [met, free] = [0, 0];
  for (let round = 0; round < 40; round += 1) {
    const blocks = Array.from({ length: whole(1, 120) }, () => randomBlock(whole));
    const skylineOver = skylinesOf(blocks, NEAREST, FURTHEST);
    // Ten lots of the same blocks, each without some of them, and each asked in turn.
    const lots = Array.from({ length: 10 }, (_, left) => [...blocks.keys()].filter((at) => at % 10 !== left));
    const skylines = lots.map((lot) => skylineOver(lot));
    for (let ask = 0; ask < 50; ask += 1) {
      const from = [whole(-3000, 3000) / 10, whole(-3000, 3000) / 10] as const;
      // Every fourth way runs along the squares, where a step to the side never comes.
      const angle = ask % 4 === 0 ? 90 * whole(0, 3) : whole(0, 3599) / 10;
      const lot = whole(0, 9);
      const skyline = skylines[lot] as Skyline;
      const look: Look = { from, way: sineAndCosine(angle), isAgainst: whole(0, 1) === 1 };
      const height = whole(0, 40);
      const rises = (lots[lot] as number[]).flatMap((at) => risesOf(blocks[at] as Block, look));
      const steepest = Math.max(0, ...rises.map(([far, high]) => (high - height) / far));
      expect(skyline.steepest(look, height)).toBeCloseTo(steepest, 9);
      expect(skyline.highest(look, height)).toBeCloseTo(
        Math.max(height, ...rises.map(([, high]) => high)),
        9,
      );
      if (steepest > 0) met += 1;
      else free += 1;
    }
  }
  expect(met).toBeGreaterThan(300);
  expect(free).toBeGreaterThan(100);
});

test('where nothing stands, nothing rises', () => {
  const look: Look = { from: [3, 4], way: [0, 1], isAgainst: true };
  const skyline = skylinesOf([], NEAREST, FURTHEST)([]);
  expect(skyline.steepest(look, 2)).toBe(0);
  expect(skyline.highest(look, 2)).toBe(2);
});

/** A block with three to six corners on a circle. Half of them have a flat top, and the others up to five that lean. */
function randomBlock(whole: ReturnType<typeof randomWholes>): Block {
  const [east, north, wide] = [whole(-250, 250), whole(-250, 250), whole(2, 30)];
  const corners = whole(3, 6);
  const plan = Array.from({ length: corners }, (_, at) => {
    const [sine, cosine] = sineAndCosine((360 * at) / corners + whole(0, 40));
    return [east + wide * cosine, north + wide * sine];
  }).flat();
  const high = whole(3, 60);
  const lean = () => whole(-15, 15) / 10;
  const tops: readonly Top[] = whole(0, 1)
    ? [[high, 0, 0]]
    : Array.from({ length: whole(2, 5) }, (): Top => {
        const [eastward, northward] = [lean(), lean()];
        return [high - eastward * east - northward * north, eastward, northward];
      });
  return { plan, tops };
}

/** Every place of a block where it may rise the most along a way, by hand: how far off it lies, and how high. */
function risesOf({ plan, tops }: Block, { from: [east, north], way, isAgainst }: Look): [number, number][] {
  let [enters, leaves] = [Number.NEGATIVE_INFINITY, FURTHEST];
  for (let at = 0; at < plan.length; at += 2) {
    const [fromE, fromN] = [plan.at(at - 2) as number, plan.at(at - 1) as number];
    const [toE, toN] = [plan[at] as number, plan[at + 1] as number];
    // Inside lies on the left of each side.
    const inside = (toE - fromE) * (north - fromN) - (toN - fromN) * (east - fromE);
    const change = (toE - fromE) * way[1] - (toN - fromN) * way[0];
    if (change > 0) enters = Math.max(enters, -inside / change);
    else if (change < 0) leaves = Math.min(leaves, -inside / change);
    else if (inside < 0) return [];
  }
  if (enters >= leaves || leaves <= NEAREST || (enters < 0 && !isAgainst)) return [];
  const first = Math.max(NEAREST, enters);
  const lines = tops.map(([up, eastward, northward]) => {
    return [up + eastward * east + northward * north, eastward * way[0] + northward * way[1]] as const;
  });
  const crossings = lines.flatMap(([here, change], one) => {
    return lines
      .slice(one + 1)
      .map(([otherHere, otherChange]) => (otherHere - here) / (change - otherChange));
  });
  return [first, leaves, ...crossings.filter((far) => far > first && far < leaves)].map((far) => {
    return [far, Math.min(...lines.map(([here, change]) => here + change * far))];
  });
}
