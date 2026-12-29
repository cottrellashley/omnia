import { type Body, comeTo } from '../parts.ts';
import { radiusOf } from '../spreads.ts';
import { compareDates } from '../time/dates.ts';
import type { Life } from '../time/life.ts';
import { groundsIn } from './ground.ts';
import { type Faults, type Records, thingsById } from './records.ts';
import { toldApart } from './sizes.ts';

/** A swarm, a cloud and a catalogue lie round the middle of a thing, in space. */
export function* inSpace(records: Records): Faults {
  const byId = thingsById(records);
  const { isOnGround } = groundsIn(records);
  for (const held of records.parts) {
    const { kind, of } = held.value;
    if (kind !== 'swarm' && kind !== 'cloud' && kind !== 'catalogue') continue;
    if (!byId.has(of)) {
      const said = `"${of}" is a happening, and has no middle that a ${kind} could lie round. Name a thing in space.`;
      yield held.wrong(['of'], said);
    } else if (isOnGround(of)) {
      const said = `"${of}" lies on the ground, and a ${kind} can lie only in space so far. Name a thing in space.`;
      yield held.wrong(['of'], said);
    }
  }
}

/** What lies round the middle of a ball shows only where it lies outside of that ball. */
export function* roundTheirBalls(records: Records): Faults {
  const byId = thingsById(records);
  const balls = new Map(
    records.parts.flatMap(({ value }) => (value.kind === 'body' ? [[value.of, value] as const] : [])),
  );
  for (const held of records.parts) {
    const { value } = held;
    const life = byId.get(value.of)?.life;
    const ball = balls.get(value.of);
    if ((value.kind !== 'swarm' && value.kind !== 'cloud') || !life || !ball) continue;
    const least = smallestWhile(value.life ?? life, ball, ball.life ?? life);
    const edge = radiusOf(value.spread);
    const [shape] = Object.keys(value.spread) as [string];
    if (edge <= least) {
      const [ends, ofBall] = toldApart(edge, least);
      const said = `This ends ${ends} from the middle of "${value.of}", which is a ball with a radius of ${ofBall}. So all of it lies inside the ball, and nobody sees it. Count from the middle, and give more.`;
      yield held.wrong(['spread', shape, 'radius'], said);
    } else if (
      'disc' in value.spread &&
      value.spread.disc.hole !== undefined &&
      value.spread.disc.hole < least
    ) {
      const [ends, ofBall] = toldApart(value.spread.disc.hole, least);
      const said = `This hole ends ${ends} from the middle of "${value.of}", which is a ball with a radius of ${ofBall}. So the ring would begin inside the ball. Count from the middle, and give no less than the radius of the ball.`;
      yield held.wrong(['spread', 'disc', 'hole'], said);
    }
  }
}

/**
 * A radius that a ball never falls below while something else is there, in metres. It is 0 where the ball is not there
 * for all of that time.
 */
function smallestWhile({ start, end }: Life, { phases }: Body, ball: Life): number {
  const endsSooner = ball.end && (!end || compareDates(ball.end.date, end.date) < 0);
  if (endsSooner || compareDates(start.date, ball.start.date) < 0) return 0;
  const during = phases.filter((phase, at) => {
    // A phase counts until the next one has been come to, because the ball goes over from the one to the other.
    const next = phases[at + 1];
    const until = next && comeTo(next);
    if (until && compareDates(until, start.date) <= 0) return false;
    // Before the date of its first phase a ball is as that phase says.
    return at === 0 || !end || !phase.date || compareDates(phase.date.date, end.date) < 0;
  });
  return Math.min(...during.map(({ radius }) => radius));
}
