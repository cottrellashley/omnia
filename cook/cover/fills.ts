import type { Id } from '../../contract/names.ts';
import { NOTHING } from '../../contract/things.ts';
import type { Stretch } from '../../contract/time/dates.ts';
import type { Block } from '../block.ts';
import { datesOf } from './there.ts';

/** What fills a thing for some of its dates, wherever none of its parts says otherwise. */
export interface Fill {
  /** Left out where nobody says what it is made of. */
  readonly material?: string | undefined;
  readonly state?: string | undefined;
  readonly dates: Stretch;
}

/** What a thing is made of on each of its dates. Most things are made of one and the same for as long as they are there. */
export function fillsOf(block: Block, id: Id): Fill[] {
  const { material, state, filledWith } = block.thing(id);
  const dates = datesOf(block, id);
  if (!filledWith) return [{ material, state, dates }];
  return filledWith.map(({ date, material, state }, at) => {
    const until = filledWith[at + 1]?.date?.date ?? dates.to;
    return { material, state, dates: { from: date?.date ?? dates.from, to: until } };
  });
}

/** The dates on which a recipe says that nothing is in a thing. */
export function emptyIn(block: Block, id: Id): Stretch[] {
  return fillsOf(block, id).flatMap(({ material, dates }) => (material === NOTHING ? [dates] : []));
}
