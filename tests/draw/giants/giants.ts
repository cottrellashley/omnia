import { readFileSync } from 'node:fs';
import type { World } from '../../../contract/world.ts';
import { materialsOf, worldIn } from '../../worlds/worlds.ts';

/**
 * A bare ball with one town, whose hills and buildings are so large that a small picture shows them from far up. Its fields
 * are the lowest layer of its ground, and lie under its river too. They can be left out.
 */
export function giants({ hasFields = true } = {}): World {
  const path = 'world.yaml';
  const whole = readFileSync(new URL(path, import.meta.url), 'utf8');
  const text = hasFields ? whole : whole.replace(/ {2}- name: fields\n.*?(?= {2}- name: park\n)/s, '');
  return worldIn([{ path, text }, materialsOf('block:giants/made-up', 'rock', 'water')]);
}
