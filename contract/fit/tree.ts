import type { Id } from '../names.ts';
import { type Faults, type Records, thingsById } from './records.ts';

/** The things make one tree. */
export function* oneTree({ things }: Records): Faults {
  const [root, ...others] = things.filter(({ value }) => value.parent === undefined);
  if (root?.value.place) {
    yield root.wrong(['place'], 'This is the root of the tree, and lies in nothing. Leave its "place" out.');
  }
  for (const other of others) {
    const said = `This has no "parent", and "${root?.value.id}" has none either. Only the root of the tree has none, so name the parent of this one.`;
    yield other.wrong([], said);
  }
  const parents = new Map(things.map(({ value }) => [value.id, value.parent]));
  for (const held of things) {
    const above: Id[] = [];
    for (let up = held.value.parent; up && !above.includes(up); up = parents.get(up)) above.push(up);
    if (!above.includes(held.value.id)) continue;
    const circle = [held.value.id, ...above].join('", in "');
    yield held.wrong(['parent'], `This lies inside itself: "${circle}". Give one of them another parent.`);
    return;
  }
}

/** A thing changes its parent, or what lies beside it in the same parent. */
export function* withinReach(records: Records): Faults {
  const byId = thingsById(records);
  for (const held of records.things) {
    const { id, parent, effects } = held.value;
    for (const [at, { on }] of effects.entries()) {
      if (on === parent || (on !== id && byId.get(on)?.parent === parent)) continue;
      const said = `"${on}" is out of reach. A thing changes its parent, or another thing in the same parent.`;
      yield held.wrong(['effects', at, 'on'], said);
    }
  }
}
