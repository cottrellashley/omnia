import { readFileSync } from 'node:fs';
import type { World } from '../../../contract/world.ts';
import { materialsOf, worldIn } from '../../worlds/worlds.ts';

/**
 * A bare ball with one town, whose hills and buildings are so large that a small picture shows them from far up. Its fields
 * are the lowest layer of its ground, and lie under its river too. They can be left out. Its hills can be so many times as
 * high.
 */
export function giants({ hasFields = true, hills = 1 } = {}): World {
  const path = 'world.yaml';
  const whole = readFileSync(new URL(path, import.meta.url), 'utf8');
  const grown = whole
    .replace(/(?<= {2}rows:\n)( {4}- .*\n)+/, (rows) =>
      rows.replace(/\d+/g, (high) => `${hills * Number(high)}`),
    )
    .replace(/(?<=ground: \[0, 0\], height: )\d+/, (high) => `${hills * Number(high)}`);
  const text = hasFields ? grown : grown.replace(/ {2}- name: fields\n.*?(?= {2}- name: park\n)/s, '');
  return worldIn([{ path, text }, materialsOf('block:giants/made-up', 'rock', 'water')]);
}
