import limits from '../../limits/limits.json' with { type: 'json' };
import type { Loops } from '../draw/loops.ts';

const { seconds: BEAT, drawingsASecond } = limits.pictures.beat;
/** Water takes so many steps in one beat. */
const STEPS = BEAT * drawingsASecond;

/** The beat once it has run for some more seconds: 0 or more, and less than 1. */
export function runOn(beat: number, seconds: number): number {
  return (beat + seconds / BEAT) % 1;
}

/** How far the beat has gone for a picture, by how that moves on it. */
export function phaseFor(loops: Loops | undefined, beat: number): number {
  if (loops === undefined) return 0;
  return loops === 'evenly' ? beat : Math.floor(beat * STEPS) / STEPS;
}
