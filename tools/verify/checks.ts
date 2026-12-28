import type { Check } from './check.ts';
import { chips } from './chips.ts';
import { clashes } from './clashes.ts';
import { folders } from './folders.ts';
import { ids } from './ids.ts';
import { links } from './links.ts';
import { gates, limits } from './made-files.ts';
import { ourWorld } from './our-world.ts';
import { photographs, softwareChip, style, tests, types } from './tools.ts';
import { waits } from './waits.ts';

/**
 * Everything that the one command looks at, in the order of its lines. A new check comes with a planted fault in
 * tests/verify/planted-faults.test.ts, which proves that the check still catches it.
 */
export const checks: readonly Check[] = [
  clashes,
  style,
  types,
  folders,
  ids,
  ourWorld,
  waits,
  chips,
  limits,
  gates,
  links,
  tests,
  softwareChip,
  photographs,
];
