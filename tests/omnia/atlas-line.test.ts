import { afterEach, expect, test, vi } from 'vitest';
import { makeAtlas, type Planet } from '../../apps/omnia/atlas.ts';

const source: Planet = { credit: 'Made up', local: 5, finest: 5, tiles: 'https://survey.invalid/' };

/** A chip that takes everything and draws nothing. */
const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;

afterEach(() => vi.unstubAllGlobals());

test('a view at rest asks for the tiles that failed as soon as the line is back', async () => {
  const page = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
  vi.stubGlobal('window', page);
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url);
    throw new Error('There is no line.');
  });
  let pictures = 0;
  const atlas = makeAtlas(gl, '/', source, () => {
    pictures += 1;
  });
  const draw = () => atlas.bind({}, [0, 0], 27_000, 97_000, 1, false);
  // Six tiles are asked for at once. Go on until each has failed.
  let count = -1;
  while (asked.length > count) {
    count = asked.length;
    draw();
    await new Promise((done) => setTimeout(done));
  }
  expect(count).toBeGreaterThan(0);
  expect(new Set(asked).size).toBe(count);
  expect(draw().missing).toBe(count);

  pictures = 0;
  page.dispatchEvent(new Event('online'));
  expect(pictures).toBe(1);
  draw();
  expect(asked.length).toBeGreaterThan(count);

  atlas.dispose();
  pictures = 0;
  page.dispatchEvent(new Event('online'));
  expect(pictures).toBe(0);
});
