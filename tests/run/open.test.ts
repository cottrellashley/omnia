import { expect, test } from 'vitest';
import { releaseAt } from '../../engine/run/open.ts';

test('a release bears the name of its folder, and its pages lie in a folder in that', () => {
  const pages = 'https://omnia.test/worlds/one/pages/';
  for (const address of ['https://omnia.test/worlds/one/', 'https://omnia.test/worlds/one']) {
    expect(releaseAt(address)).toEqual({ name: 'one', pages });
  }
  const { name } = releaseAt(new URL('/worlds/the first draft, 2027/', 'https://omnia.test').href);
  expect(name).toBe('the first draft, 2027');
});

test('the revision of a release goes along to its pages, and changes nothing of its name', () => {
  const pages = 'https://omnia.test/worlds/one/pages/?revision=0f1e';
  for (const address of ['https://omnia.test/worlds/one/', 'https://omnia.test/worlds/one']) {
    expect(releaseAt(`${address}?revision=0f1e`)).toEqual({ name: 'one', pages });
  }
});
