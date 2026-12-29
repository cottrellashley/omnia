import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { asPlanes, BYTES_A_LIGHT, lightsIn } from '../../contract/catalogue-page.ts';
import { type Catalogue, type ListedLight, NUMBERS_A_LIGHT } from '../../contract/catalogues.ts';
import { contentIn, layOut } from '../../contract/page-file.ts';
import { type CatalogueHeader, hashOf } from '../../contract/pages.ts';
import { readWorld } from '../../contract/world.ts';
import { randomWholes } from '../random.ts';

/* Many lights that somebody has found one by one: what a recipe says of them, and the page that holds them. */

const GOOD = readFileSync(new URL('./good.yaml', import.meta.url), 'utf8');

const STARS = `
part: catalogue
of: block:good/all
look: stars
material: gas
zero: 2000-01-01 12:00
there: [{ date: 1000, share: 0 }, { date: 1500, share: 1 }]
lights:
  - [-2.4e17, 0, 1.8e17, 12000, -300, 0, 3.8e26, 5800]
  - [0, 9e16, -0, 0, 0, 0, 2e28, 10100]
evidence: [{ source: block:good/source, sure: measured }]
`;

function worldWith(...recipes: readonly string[]) {
  return readWorld([GOOD, ...recipes].map((text, at) => ({ path: `${at}.yaml`, text })));
}

describe('a catalogue', () => {
  test('holds each light as its recipe has it', () => {
    const found = worldWith(STARS).world?.parts.find((part): part is Catalogue => part.kind === 'catalogue');
    expect(found).toMatchObject({
      name: 'catalogue',
      look: 'stars',
      material: 'gas',
      // Noon of the first day of 2000.
      zero: { day: expect.any(Number), nanoseconds: 12 * 3600 * 1e9 },
      there: [{ share: 0 }, { share: 1 }],
      lights: [
        [-2.4e17, 0, 1.8e17, 12000, -300, 0, 3.8e26, 5800],
        [0, 9e16, 0, 0, 0, 0, 2e28, 10100],
      ],
    });
    // -0 and 0 would be two pages for one catalogue.
    expect(found?.lights[1]?.every((number) => !Object.is(number, -0))).toBe(true);
  });

  test('is the only one of its thing', () => {
    const faults = worldWith(STARS, STARS).faults ?? [];
    expect(faults.map(({ said }) => said).join('\n')).toMatch(/catalogue/);
  });

  test('tells which of many lights is wrong, by its own line', () => {
    const wrong = STARS.replace('2e28', '0');
    const line = wrong.split('\n').findIndex((words) => words.includes('9e16')) + 1;
    expect(worldWith(wrong).faults).toEqual([
      expect.objectContaining({
        line,
        said: 'This light gives out nothing, so nobody could have found it. Give more than 0 watts.',
      }),
    ]);
  });
});

describe('the page of a catalogue', () => {
  const whole = randomWholes(77n);
  const random = () => whole(0, 2 ** 32) / 2 ** 32;
  const [RADIUS, WATTS] = [3e20, 4e31];
  const powerOf = (least: number, most: number) => least * (most / least) ** random();
  const either = () => (random() < 0.5 ? -1 : 1);
  const lights = Array.from({ length: 500 }, (): ListedLight => {
    const [x, y, z] = [0, 1, 2].map(() => either() * powerOf(1e15, RADIUS / 2)) as [number, number, number];
    const [a, b, c] = [0, 1, 2].map(() => either() * powerOf(1, 1e6)) as [number, number, number];
    return [x, y, z, a, b, c, powerOf(1e22, WATTS), powerOf(1000, 50_000)];
  });
  const header: CatalogueHeader = {
    contract: 0,
    holds: 'catalogue',
    of: 'block:good/all',
    entries: lights.length,
  };
  const planes = asPlanes(lights, { radius: RADIUS, watts: WATTS });

  test('gives each light back where it stands, and the rest of it nearly', () => {
    const { value: back } = lightsIn(header, planes);
    if (!back) throw new Error('These lights cannot be read.');
    expect(back).toHaveLength(lights.length * NUMBERS_A_LIGHT);
    for (const [at, light] of lights.entries()) {
      const [x, y, z, a, b, c, watts, kelvin] = back.slice(at * NUMBERS_A_LIGHT) as unknown as ListedLight;
      const [place, own] = [[x, y, z].map((by) => by * RADIUS), light.slice(0, 3)];
      const off = Math.hypot(...place.map((by, axis) => by - (own[axis] as number)));
      // An eye cannot tell two lights apart that stand 60 seconds of arc from each other, and these stand 4 off at most.
      expect(off / Math.hypot(...own)).toBeLessThan((4 / 3600) * (Math.PI / 180));
      const rest = [a * RADIUS, b * RADIUS, c * RADIUS, watts * WATTS, kelvin];
      for (const [which, number] of rest.entries()) {
        expect(Math.abs(number / (light[3 + which] as number) - 1)).toBeLessThan(1 / 250);
      }
    }
  });

  test('comes back from its file as it was laid out', async () => {
    const file = layOut(header, [], [planes]);
    const { value } = await contentIn(await hashOf(file), file);
    expect(value).toEqual({ header, lights: lightsIn(header, planes).value });
  });

  test('is refused where it holds more or fewer lights than it says', () => {
    const { fault } = lightsIn({ ...header, entries: 499 }, planes);
    const said = `This page should hold 499 lights of ${BYTES_A_LIGHT} bytes, and it holds ${planes.length} bytes. Ask again.`;
    expect(fault).toBe(said);
  });
});
