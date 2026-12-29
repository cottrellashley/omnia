import type { Shown } from '../../../engine/act/notices.ts';
import { stepAt } from '../ruler.ts';

/** A reading page follows the id within a release. Its title can change with the date or language. */
export interface Subject {
  readonly id: string;
  readonly name: string;
  readonly kind: 'thing' | 'material' | 'place';
}

/**
 * A named pick comes first, then the same step as the foot of the picture. A sample angle can outlast
 * the zoom into matter. Until a notice identifies the specimen, keep the last named step on that path.
 */
export function subjectOf({ view, chosen, names, around }: Shown): Subject {
  const absent = chosen.state === 'there' ? undefined : view.chosen;
  if (view.picked !== undefined && view.picked !== absent) {
    const step = around.find(({ thing }) => thing === view.picked);
    const pick = names.find(({ thing }) => thing === view.picked) ?? step;
    if (pick) return { id: pick.thing, name: pick.name, kind: step?.isOnGround ? 'place' : 'thing' };
  }

  const path = absent === undefined ? around : around.filter(({ thing }) => thing !== absent);
  const step = stepAt(path, view.width);
  if (step) return { id: step.thing, name: step.name, kind: step.isOnGround ? 'place' : 'thing' };

  // The engine can know that the choice is gone before it has the page of its stand-in.
  if (chosen.about === absent) return { id: 'view', name: 'This view', kind: 'place' };
  const named = names.find(({ thing }) => thing === chosen.about);
  return { id: chosen.about, name: named?.name ?? 'This view', kind: 'thing' };
}
