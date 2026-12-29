import { expect, test } from 'vitest';
import type { Catalogue, ListedLight } from '../../contract/catalogues.ts';
import { blockOf } from '../../cook/block.ts';
import { catalogueOutside, catalogueTooLarge, pageOfCatalogue } from '../../cook/outside/catalogues.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { randomWholes } from '../random.ts';
import { tinyWorld } from '../worlds/worlds.ts';

/* What the cook says of the lights that somebody has found one by one, and how many of them it takes. */

const { atMostLights: MOST_LIGHTS, atMostKiB: MOST_KIB } = limits.line.catalogue;

const small = blockOf(tinyWorld('one')).catalogue('block:one/system') as Catalogue;

/** The catalogue of the tiny world with so many lights, each of them any number at all. */
function withLights(many: number): Catalogue {
  const random = randomWholes(256n);
  const upTo = (most: number) => (most * random(-1e9, 1e9)) / 1e9;
  const light = (): ListedLight => [
    ...([upTo(1e18), upTo(1e18), upTo(1e18)] as const),
    ...([upTo(3e4), upTo(3e4), upTo(3e4)] as const),
    2e27 + upTo(1e27),
    9000 + upTo(6000),
  ];
  return { ...small, lights: Array.from({ length: many }, light) };
}

test('the outside of a thing tells of its catalogue what a picture has to know before the page is here', () => {
  const { of, evidence, lights, ...told } = small;
  const { count, radius, watts, least, ...rest } = catalogueOutside(small);
  expect(count).toBe(lights.length);
  const far = lights.map(([x, y, z]) => Math.hypot(x, y, z));
  expect(radius).toBe(Math.max(...far));
  expect(watts).toBe(Math.max(...lights.map((light) => light[6])));
  // How bright the faintest looks from the middle. Whatever looks as bright from there makes way.
  const seen = lights.map((light, at) => light[6] / (4 * Math.PI * (far[at] as number) ** 2));
  expect(least).toBeCloseTo(Math.min(...seen), 30);
  expect(told).toMatchObject(rest);
});

test('a catalogue has room for as many lights as its page and a picture have, and is refused above that', async () => {
  const full = withLights(MOST_LIGHTS);
  const page = await pageOfCatalogue(full);
  // Numbers by chance hardly pack at all, so any catalogue that is as long fits into a page.
  expect(page.file.length / 1024).toBeGreaterThan(0.8 * MOST_KIB);
  expect(catalogueTooLarge(full, page)).toBeUndefined();

  const over = withLights(MOST_LIGHTS + 1);
  expect(catalogueTooLarge(over, await pageOfCatalogue(over))).toBe(
    'The catalogue of "block:one/system" has 8,193 lights, and a picture has room for 8,192. ' +
      'Leave out its faintest lights. A swarm can show such ones by a rule.',
  );
  const heavy = { ...page, file: new Uint8Array(MOST_KIB * 1024 + 1) };
  expect(catalogueTooLarge(full, heavy)).toMatch(
    /^The catalogue of "block:one\/system" takes 128\.0 KiB, and one page may take no more than 128 KiB\. /,
  );
});
