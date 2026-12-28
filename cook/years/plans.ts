import { hasGround, largestGround } from '../../contract/fit/ground.ts';
import type { Ground } from '../../contract/ground.ts';
import type { Id } from '../../contract/names.ts';
import type { Body } from '../../contract/parts.ts';
import { type Carrier, NO_PLATE, type Pair } from '../../contract/places.ts';
import type { Offset } from '../../contract/plane.ts';
import type { Release } from '../../contract/release.ts';
import type { Thing } from '../../contract/things.ts';
import type { Stretch } from '../../contract/time/dates.ts';
import { type Block, ballUnder } from '../block.ts';
import type { Made } from '../made.ts';
import { stretchOf } from '../map/keys.ts';
import { calledPart, calledRelease, calledThing, fieldsIn } from '../pieces.ts';

/** What something that is built covers of the ground, and when. */
export interface Plan extends Stretch {
  /** The line round it, in metres to the east and to the north of the middle of its sheet. */
  readonly outline: readonly Offset[];
}

/** The plans on one flat sheet, which touches the ball in its middle. */
export interface PlansOnSheet {
  readonly middle: Pair;
  readonly plans: readonly Plan[];
}

/** All that shows as one shape: whatever is built on a ball, has one look and one width of gaps, and lies on one plate. */
export interface BuiltUp {
  readonly look: string;
  /** Up to this width, in metres, the ground between two plans belongs to the shape. */
  readonly gaps: number;
  readonly plate: Carrier;
  /** The radius of the ball in metres. */
  readonly radius: number;
  readonly sheets: readonly PlansOnSheet[];
}

/** Gives all that is built on a ball and shows as one, with the pieces of the recipes that say so. */
export type Builds = (block: Block, of: Id) => readonly Made<BuiltUp>[];

/** What the recipes have built. Every piece of ground whose buildings show as one shape is asked here. */
export const builtOn: Builds = (block, of) => {
  const ball = block.ball(of);
  if (!ball || !hasGround(ball.phases)) return [];
  const radius = largestGround(ball.phases);
  const all = block.things.flatMap((id) => {
    const ground = block.ground(id);
    const isHere = ground?.builtUp !== undefined && ballUnder(block, id)?.of === of;
    return isHere ? [sheetOf(block, ground)] : [];
  });
  const alike = Map.groupBy(all, ({ look, gaps, plate }) => JSON.stringify([look, gaps, plate]));
  return [...alike.values()].map((alike) => {
    const [{ look, gaps, plate }] = alike as [Sheet];
    return {
      value: { look, gaps, plate, radius, sheets: alike.map(({ sheet }) => sheet) },
      from: [
        ...new Set([...fieldsIn<Body>(calledPart(ball), 'phases'), ...alike.flatMap(({ from }) => from)]),
      ],
    };
  });
};

interface Sheet extends Pick<BuiltUp, 'look' | 'gaps' | 'plate'> {
  readonly sheet: PlansOnSheet;
  readonly from: readonly string[];
}

function sheetOf(block: Block, ground: Ground): Sheet {
  const { place, life } = block.thing(ground.of);
  const { builtUp, buildings } = ground;
  if (!builtUp || !place || !('ground' in place)) {
    throw new Error(`Nothing that is built on "${ground.of}" shows as one shape, and it was asked for.`);
  }
  const { present } = block.release;
  return {
    ...builtUp,
    plate: place.plate ?? NO_PLATE,
    sheet: {
      middle: place.ground,
      plans: buildings.map(({ outline, life: own = ground.life ?? life }): Plan => {
        return { outline, ...stretchOf(own, present) };
      }),
    },
    from: [
      ...fieldsIn<Ground>(calledPart(ground), 'builtUp', 'buildings', 'life'),
      ...fieldsIn<Thing>(calledThing(ground.of), 'place', 'life'),
      ...fieldsIn<Release>(calledRelease(), 'present'),
    ],
  };
}
