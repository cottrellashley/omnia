import type { Building, Style } from '../../contract/buildings.ts';
import type { Ground } from '../../contract/ground.ts';
import { type Offset, wayTo } from '../../contract/plane.ts';
import { TILT } from '../../contract/tilt.ts';
import type { Stretch } from '../../contract/time/dates.ts';
import { dressOf } from '../../kit/templates/building/dress.ts';
import { middleOf, type Shaped, type ShapedStyle } from '../../kit/templates/building/from-recipe.ts';
import { joined, type Stands, type Standing as Stay } from '../lives/standing.ts';
import { stretchOf } from '../map/keys.ts';
import { calledPart, fieldsIn } from '../pieces.ts';
import type { Memory } from '../work/record.ts';
import { inTurns } from '../work/turns.ts';
import { heightsRestOn } from './heights.ts';
import { groundsOn, type Lying, surenessOf } from './lying.ts';
import { plotsUnder } from './plots.ts';
import type { BuildingsToRaise } from './raise.ts';
import { pieceUnder } from './relief.ts';
import { both, type Plot, type Square, squaresOf } from './squares.ts';

/*
 * The buildings of a piece of ground, as something that stands there for some years.
 *
 * A page holds what a map tells of a building: its plan, its height, its roof and its colours, with which of its sides the
 * one angle ever sees and how much sky falls on them. Its walls, its windows and its roof are made out of that by the
 * visitor's machine. So a building takes few bytes, and a town of any size is made by the same few rules.
 */

/** So wide are the squares of ground whose buildings are made and looked at in one go, in metres. */
const SQUARE = 500;

/** So many squares are handed out at once. More than there are processors, so that none waits for its next one. */
const AT_ONCE = 32;

/** The buildings that stand on a ball, by the plates that carry them. */
export const buildingsOn: Stands = (block, of, memory) => {
  const towns = groundsOn(block, of).filter(({ ground }) => ground.buildings.length > 0);
  const byPlate = [...Map.groupBy(towns, ({ plate }) => plate)];
  return Promise.all(
    byPlate.map(async ([plate, lying]) => {
      const { present } = block.release;
      const standing = await Promise.all(lying.map((one) => townOn(one, present, memory)));
      return {
        value: { of, radius: (lying[0] as Lying).radius, plate, standing: standing.flat(), join: joined },
        from: [
          ...new Set(
            lying.flatMap(({ ground }) => [
              ...heightsRestOn(block, ground),
              ...fieldsIn<Ground>(calledPart(ground), 'heading', 'styles', 'buildings', 'evidence'),
            ]),
          ),
        ],
      };
    }),
  );
};

/** What one memory knows of each ground. The cook asks for a town, and its proof asks for the same one again. */
const TOWNS = new WeakMap<Memory, Map<Ground, Promise<readonly Stay[]>>>();

function townOn(lying: Lying, present: Present, memory: Memory): Promise<readonly Stay[]> {
  const known = TOWNS.get(memory) ?? new Map<Ground, Promise<readonly Stay[]>>();
  TOWNS.set(memory, known);
  const town = known.get(lying.ground) ?? staysOf(lying, present, memory);
  known.set(lying.ground, town);
  return town;
}

type Present = Parameters<typeof stretchOf>[1];

/** Makes all that is built on a ground, square by square. What is too small to be seen is left out. */
async function staysOf(lying: Lying, present: Present, memory: Memory): Promise<readonly Stay[]> {
  const { ground, compass, radius } = lying;
  const { buildings, heading } = ground;
  const facing = { heading, tilt: TILT };
  const styles = new Map(ground.styles.map((style, at) => [style.name, { at, style }]));
  const styleOf = ({ style }: Building) => styles.get(style) as { at: number; style: Style };
  const shapedStyles = ground.styles.map(shapedStyle);
  const plotUnder = plotsUnder(facing);
  const places = buildings.map((building) => {
    const at = middleOf(building.outline);
    return { at, height: lying.heightAt(at) };
  });
  const plots = buildings.map((building, of) => {
    const { at, height } = places[of] as { at: Offset; height: number };
    return plotUnder(building, styleOf(building).style.roof, at, height);
  });
  function givenFor({ near, own }: Square): BuildingsToRaise {
    const its = near.map((of) => buildings[of] as Building);
    const lasts = oneOfEach(its.map(({ life = lying.life }) => stretchOf(life, present)));
    const box = near.map((of) => (plots[of] as Plot).onGround).reduce(both);
    return {
      facing,
      near: its.map(shapedOf),
      styled: its.map((building) => styleOf(building).at),
      styles: shapedStyles,
      lasting: lasts.places,
      stretches: lasts.each,
      own,
      ...(lying.relief && { relief: pieceUnder(lying.relief, box) }),
    };
  }
  const usually = surenessOf(ground.evidence, 'buildings');
  const stays: (Stay | undefined)[] = Array(buildings.length);
  await inTurns(squaresOf(plots, SQUARE), AT_ONCE, async (square) => {
    const raised = await memory.work('raise buildings', givenFor(square));
    const [all, sizes] = [Buffer.from(raised.bytes, 'base64'), numbersIn(raised.sizes)];
    let from = 0;
    for (const [place, length] of raised.lengths.entries()) {
      if (length === 0) continue;
      const of = square.near[square.own[place] as number] as number;
      const [building, { at, height }] = [buildings[of] as Building, places[of] as (typeof places)[number]];
      stays[of] = {
        way: wayTo(compass, at, radius),
        facing: compass.north,
        height,
        life: building.life ?? lying.life,
        ...(building.whole && { whole: building.whole }),
        size: sizes[2 * place] as number,
        reach: sizes[2 * place + 1] as number,
        sure: building.sure ?? usually,
        own: dressOf(building, styleOf(building).style),
        shape: {
          bytes: Uint8Array.from(all.subarray(from, from + length)),
          faces: raised.faces[place] as number,
        },
      };
      from += length;
    }
  });
  return stays.filter((stay) => stay !== undefined);
}

function shapedOf(building: Building): Shaped {
  const {
    style: _,
    wallColour: __,
    roofColour: ___,
    life: ____,
    whole: _____,
    sure: ______,
    ...shaped
  } = building;
  return shaped;
}

/** Each stretch once, and for every one that was given its place among them. */
function oneOfEach(stretches: readonly Stretch[]): { each: Stretch[]; places: number[] } {
  const [each, known]: [Stretch[], Map<string, number>] = [[], new Map()];
  const places = stretches.map((stretch) => {
    const { from, to } = stretch;
    const word = `${from.day} ${from.nanoseconds} ${to.day} ${to.nanoseconds}`;
    const place = known.get(word) ?? each.push(stretch) - 1;
    known.set(word, place);
    return place;
  });
  return { each, places };
}

function shapedStyle({ floor, bay, roof }: Style): ShapedStyle {
  const { look: _, material: __, state: ___, colour: ____, ...shape } = roof;
  return { roof: shape, ...(floor !== undefined && { floor }), ...(bay !== undefined && { bay }) };
}

function numbersIn(text: string): Float64Array {
  return new Float64Array(Uint8Array.from(Buffer.from(text, 'base64')).buffer);
}
