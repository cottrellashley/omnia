import { sineAndCosine } from './angles.ts';
import { type Offset, offset } from './plane.ts';
import { andThen, inside, number, optional, type Reader, record, refuse, say } from './reading.ts';

/*
 * The foot of a building by a few numbers, in place of its corners.
 *
 * A map gives corners, and a person who describes something round does not: they know where its middle is, and how wide it
 * is. So a recipe may tell a column, a tank, a dome or a block that way. With four corners it is a box, and with sixteen it
 * looks round.
 */
export interface Foot {
  readonly at: Offset;
  /** How wide it is from side to side, and how deep from its front to its back, in metres. */
  readonly across: Offset;
  /** The way that its front looks, in degrees from north toward east. */
  readonly facing: number;
  /** How many corners stand for the line round it. One of its edges lies in the middle of the front. */
  readonly corners: number;
  /** How deep the folds round it are, as a share of how wide it is: every other corner lies so much nearer to the middle. */
  readonly folds: number;
}

const wide = number('metres, more than 0', (length) => length > 0);

const across: Reader<Offset> = (given) => {
  const { value } = given;
  if (typeof value === 'number') return [wide(given), value];
  const [side, deep, ...more] = Array.isArray(value) ? value : [];
  if (!(side > 0) || !(deep > 0) || !Number.isFinite(side + deep) || more.length > 0) {
    return refuse(given, 'Give one width in metres, or [from side to side, from front to back].');
  }
  return [side, deep];
};

export const foot: Reader<Foot> = andThen(
  record<Foot>({
    at: offset,
    across,
    facing: optional(
      number('degrees, from 0 up to 360', (angle) => angle >= 0 && angle < 360),
      0,
    ),
    corners: optional(
      number('a whole number from 3 to 64', (count) => Number.isInteger(count) && count >= 3 && count <= 64),
      4,
    ),
    folds: optional(
      number('a share, from 0 up to 0.5', (share) => share >= 0 && share <= 0.5),
      0,
    ),
  }),
  (foot, given) => {
    if (foot.folds === 0 || foot.corners % 2 === 0) return foot;
    const said = `Folds go in and out by turns, and this foot has ${foot.corners} corners. Give it an even number of them.`;
    return say(inside(given, 'corners'), said);
  },
);

/**
 * The corners of a foot, in order. The edges in the middle of its front and of its back lie just as far apart as it is deep,
 * and where the number of corners can be shared by four, those of its sides as far as it is wide.
 */
export function cornersOf({ at, across: [side, deep], facing, corners, folds }: Foot): Offset[] {
  const [ahead, along] = sineAndCosine(facing);
  const [, toEdge] = sineAndCosine(180 / corners);
  return Array.from({ length: corners }, (_, corner): Offset => {
    const [toRight, forward] = sineAndCosine(((corner + 0.5) * 360) / corners);
    const share = (corner % 2 === 0 ? 1 : 1 - folds) / (2 * toEdge);
    const [right, front] = [toRight * share * side, forward * share * deep];
    return [at[0] + right * along + front * ahead, at[1] + front * along - right * ahead];
  });
}
