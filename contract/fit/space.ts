import { groundsIn } from './ground.ts';
import { type Faults, type Records, thingsById } from './records.ts';

/** A swarm and a cloud lie round the middle of a thing, in space. */
export function* inSpace(records: Records): Faults {
  const byId = thingsById(records);
  const { isOnGround } = groundsIn(records);
  for (const held of records.parts) {
    const { kind, of } = held.value;
    if (kind !== 'swarm' && kind !== 'cloud') continue;
    if (!byId.has(of)) {
      const said = `"${of}" is a happening, and has no middle that a ${kind} could lie round. Name a thing in space.`;
      yield held.wrong(['of'], said);
    } else if (isOnGround(of)) {
      const said = `"${of}" lies on the ground, and a ${kind} can lie only in space so far. Name a thing in space.`;
      yield held.wrong(['of'], said);
    }
  }
}
