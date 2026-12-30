import { expect, test } from 'vitest';
import { lawOf, shareBelow } from '../../contract/laws.ts';
import { shareThere } from '../../engine/brain/by-date.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

const parts = cosmos.parts.filter((part) => part.of === inCosmos('milky-way'));

function layer(name: string) {
  const part = parts.find((one) => one.kind === 'cloud' && one.name === name);
  if (part?.kind !== 'cloud' || !part.dims || !('disc' in part.spread)) throw new Error(name);
  return { ...part, disc: part.spread.disc, depth: -Math.log1p(-part.dims) };
}

const veil = layer('diffuse dust');
const lane = layer('dust');

test('infall hands its light back to the first disc before the lanes grow', () => {
  const gas = parts.find((one) => one.kind === 'cloud' && one.name === 'gas of the first disc');
  if (gas?.kind !== 'cloud' || !gas.assembly) throw new Error('No assembly history');
  const share = (year: string) => shareThere(gas.assembly, dateOf(year));
  expect(share('-13300000000')).toBe(0);
  expect(share('-12000000000')).toBeCloseTo(0.34);
  expect(share('-10000000000')).toBeGreaterThan(0.8);
  const settle = gas.assembly.at(-1)?.date?.date;
  if (!settle) throw new Error('No end of assembly');
  expect(settle).toEqual(lane.there?.[0]?.date?.date);
  expect(shareThere(gas.assembly, settle)).toBe(1);
  expect(shareThere(gas.there, settle)).toBeGreaterThan(0);
  expect(shareThere(lane.there, settle)).toBe(0);
  expect(shareThere(gas.there, cosmos.release.present)).toBe(0);
});

test('the lanes form with the young stellar arms, taking dust from the wider disc', () => {
  const stars = parts.find((one) => one.kind === 'swarm' && one.name === 'young stars');
  if (stars?.kind !== 'swarm' || !('disc' in stars.spread)) throw new Error('No young disc');
  expect(lane.there).toEqual(stars.there?.slice(0, 2));
  if (!lane.disc.arms || !stars.spread.disc.arms) throw new Error('No spiral arms');
  const { zero: ahead, ...dustTurn } = lane.disc.arms.turn;
  const { zero: behind, ...starTurn } = stars.spread.disc.arms.turn;
  expect(dustTurn).toEqual(starTurn);
  expect(ahead).not.toEqual(behind);
  expect(veil.disc.arms).toBeUndefined();
  expect(veil.rags).toBe(0);
  expect([veil.disc.radius, veil.disc.half]).toEqual([lane.disc.radius, lane.disc.half]);
  expect(shareThere(veil.there, dateOf('-13000000000'))).toBe(0);
  expect(shareThere(lane.there, dateOf('-10000000000'))).toBe(0);
  // Before the arm pattern and billows redistribute it, the reference column is unchanged at every date.
  for (const year of [-9000000000, -8500000000, -8000000000, -7500000000, -7000000000, 2000]) {
    const date = dateOf(String(year));
    const depth = [veil, lane].reduce((sum, dust) => sum + dust.depth * shareThere(dust.there, date), 0);
    expect(Math.exp(-depth)).toBeCloseTo(0.45, 7);
  }
});

test('the two half heights and the present column split follow the solar neighbourhood example', () => {
  // Guo et al. 2025, table 1b. An exponential has half its column within ln(2) scale heights.
  const pc = 3.085677581e16;
  for (const [dust, height] of [
    [lane, 87.3],
    [veil, 179.6],
  ] as const) {
    const law = lawOf({ disc: dust.disc });
    if (law.sort !== 'disc') throw new Error('No dust disc');
    const at = (height * Math.LN2 * pc) / dust.disc.radius;
    expect(shareBelow(law, at) - shareBelow(law, -at)).toBeCloseTo(0.5, 1);
    expect(dust.light).toBeUndefined();
  }
  const thin = 0.062 * 87.3;
  const broad = 0.021 * 179.6;
  const diffuse = veil.depth * shareThere(veil.there, cosmos.release.present);
  expect(lane.depth / (lane.depth + diffuse)).toBeCloseTo(thin / (thin + broad), 7);
});

test('the two luminous arm clouds keep their combined power as the lanes appear', () => {
  const watts = ['glowing hydrogen', 'blue light of the arms'].map((name) => {
    const part = parts.find((one) => one.kind === 'cloud' && one.name === name);
    if (part?.kind !== 'cloud' || !part.light) throw new Error(name);
    expect(part.there).toEqual(lane.there);
    return part.light.watts;
  });
  expect(watts.reduce((a, b) => a + b) / 1.18e37).toBeCloseTo(1, 12);
});
