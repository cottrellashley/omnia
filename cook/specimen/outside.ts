import type { Grains } from '../../contract/forms.ts';
import type { Specimen } from '../../contract/specimens.ts';
import type { GrainOutside, Outsides } from '../../contract/way-down.ts';
import { type Mixed, mixed } from './colours.ts';
import { widthOfGrain } from './grains.ts';

/** How rough the outside of something is that is not made of grains. It is a little less smooth than still water. */
const ROUGH = 0.2;

/** Whether a sample is one block that was cut out of a surface, and has a side that lies in that. */
export function isBlock({ pieces, top }: Pick<Specimen, 'pieces' | 'top'>): boolean {
  return top !== undefined && pieces.some(({ madeOf }) => madeOf.some((form) => 'block' in form));
}

/** How a material looks from outside whose way down begins with this sample. */
export function outsideOfSample({
  pieces,
  surface,
  medium,
}: Pick<Specimen, 'pieces' | 'surface' | 'medium'>): Outsides {
  if (surface) return { wash: surface.wash, rough: surface.rough, grains: [] };
  const forms = pieces.flatMap(({ madeOf }) => madeOf);
  const grains = forms.find((form) => 'grains' in form);
  if (grains) return outsideOfGrains(grains);
  const cutOut = forms.find((form) => 'block' in form);
  if (cutOut) return { wash: cutOut.wash, rough: cutOut.rough, grains: [] };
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
