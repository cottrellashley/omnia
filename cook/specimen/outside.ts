import type { Grains } from '../../contract/forms.ts';
import type { Specimen } from '../../contract/specimens.ts';
import type { GrainOutside, Outsides } from '../../contract/way-down.ts';
import { type Mixed, mixed } from './colours.ts';
import { widthOfGrain } from './grains.ts';

/** How rough the outside of something is that is not made of grains. It is a little less smooth than still water. */
const ROUGH = 0.2;

/** How a material looks from outside whose way down begins with this sample. */
export function outsideOfSample({ pieces, medium }: Pick<Specimen, 'pieces' | 'medium'>): Outsides {
  const block = pieces.flatMap(({ madeOf }) => madeOf).find((form) => 'grains' in form);
  if (block) return outsideOfGrains(block);
  // Some of it lies toward the lamp and some away from it. From outside, both are seen at once.
  const sides: Mixed[] = [medium.dark, medium.light].map((wash) => ({ wash, share: 1 / 2 }));
  return { wash: mixed(sides), rough: ROUGH, grains: [] };
}

function outsideOfGrains({ grains }: Grains): Outsides {
  const { sorts } = grains;
  const all = sorts.reduce((sum, { share }) => sum + share, 0);
  const each = widthOfGrain(grains);
  const sides = sorts.map(({ wash, rough, share, size }): GrainOutside => {
    return { wash, rough, size: each * size, share: share / all };
  });
  return {
    wash: mixed(sides),
    rough: sides.reduce((sum, { rough, share }) => sum + rough * share, 0),
    grains: sides,
  };
}
