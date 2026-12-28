import { buildingsOn } from '../ground/buildings.ts';
import type { Stands } from './standing.ts';

/** Everything that the recipes put on the ground of a thing. Each kind that stands somewhere for some time is asked here. */
export const standsOn: Stands = (block, of) => buildingsOn(block, of);
