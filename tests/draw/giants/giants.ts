import { readFileSync } from 'node:fs';
import type { World } from '../../../contract/world.ts';
import { materialsOf, worldIn } from '../../worlds/worlds.ts';

/** A bare ball with one town, whose hills and buildings are so large that a small picture shows them from far up. */
export function giants(): World {
  const path = 'world.yaml';
  const text = readFileSync(new URL(path, import.meta.url), 'utf8');
  return worldIn([{ path, text }, materialsOf('block:giants/made-up', 'rock', 'water')]);
}
