import type { Widths } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Body, MapLayer } from '../../contract/parts.ts';
import type { Specimen } from '../../contract/specimens.ts';
import { NOTHING } from '../../contract/things.ts';
import { compareDates, type Stretch } from '../../contract/time/dates.ts';
import { type Block, inOrder } from '../block.ts';
import { stepsFrom } from '../directory/materials.ts';
import { stretchOf } from '../map/keys.ts';
import { type Area, holesIn, within } from './areas.ts';
import { bodyShownFor, datesOf, inTheMiddleOf, stretchOfBall } from './there.ts';

/*
 * What the zoom shows below the finest ground: the samples of what lies there.
 *
 * A visitor zooms into the material that lies on top at the place in the middle of the picture. The index of cover
 * speaks of a thing, and not of the places on it. So it is assumed that whatever lies anywhere on a body can be on top
 * where somebody looks, for as long as it is there. A picture is promised only where all of that has a sample that shows
 * one. What stands on the ground is left out, because each of those is made of something of its own.
 */

/** A sample is seen from the width that is so many times its reach, down to the one that goes so many times into it. */
const SEEN = 45;

/** In a view as wide as this share of its reach, a sample hides all of the one that it lies in. */
const FILLS = 0.98;

/** What the samples show on some dates and at some widths. */
export interface ShownByMatter extends Area {
  readonly shows: Specimen['shows'];
  /** In words, for a message. */
  readonly by: string;
}

/** A material that can lie on top, and when. Without a state, it is in the first one of its record. */
interface OnTop extends Area {
  readonly material: string;
  readonly state?: string | undefined;
}

const EVERY_WIDTH: Widths = { from: 0 };

/** What the samples show while a thing is chosen. Where some of them are pictures and others diagrams, it is a diagram. */
export function samplesFor(block: Block, id: Id): ShownByMatter[] {
  const shown = bodyShownFor(block, id);
  // Where nobody says what something on the ground is made of, the ground under it counts.
  const tops = [...topsOf(block, shown), ...(shown === id ? [] : itself(block, id))];
  if (tops.length === 0) return [];
  const all: Area = { dates: datesOf(block, shown), widths: EVERY_WIDTH };
  const nothingThere = holesIn(all, tops);
  const wherever = (shows: (sample: Specimen) => boolean) => {
    const without = tops.flatMap((top) => {
      const seen = samplesOf(block, top).filter(({ sample }) => shows(sample));
      return holesIn(
        top,
        seen.map(({ widths }) => ({ dates: top.dates, widths })),
      );
    });
    return holesIn(all, [...nothingThere, ...without]);
  };
  const materials = [...new Set(tops.map(({ material }) => material))].sort(inOrder);
  const by = `the way down into ${materials.map((name) => `"${name}"`).join(' and ')}`;
  const pictures = wherever(({ shows }) => shows === 'picture');
  const diagrams = wherever(() => true).flatMap((area) => holesIn(area, pictures));
  return [
    ...pictures.map((area): ShownByMatter => ({ ...area, shows: 'picture', by })),
    ...diagrams.map((area): ShownByMatter => ({ ...area, shows: 'diagram', by })),
  ];
}

/**
 * Each sample on the way down from what lies on top, and the widths at which it is seen. It serves until the next one
 * fills the picture. Where that is too small to be seen by then, nobody has made what lies between the two.
 */
function samplesOf(
  block: Block,
  { material, state }: OnTop,
): { readonly sample: Specimen; readonly widths: Widths }[] {
  const { states } = block.material(material);
  const { sample } = states.find(({ name }) => name === (state ?? name)) ?? {};
  return stepsFrom(block, sample).map((sample, at, all) => {
    const [{ reach }, next] = [sample, all[at + 1]];
    const isInTime = next !== undefined && reach <= SEEN * SEEN * next.reach;
    return { sample, widths: { from: isInTime ? FILLS * next.reach : reach / SEEN, to: SEEN * reach } };
  });
}

/**
 * All that can be on top in the middle of a thing. A ball hides whatever is in it, and what lies in the middle of
 * something else hides that.
 */
function topsOf(block: Block, id: Id): OnTop[] {
  const ball = block.ball(id);
  const onBall = ball ? topsOfBall(block, id, ball) : [];
  const inside = inTheMiddleOf(block, id);
  const isInside = inside.map((child) => ({ dates: datesOf(block, child), widths: EVERY_WIDTH }));
  const noBall = holesIn({ dates: datesOf(block, id), widths: EVERY_WIDTH }, onBall);
  return [
    ...onBall,
    ...noBall.flatMap((area) => [
      ...within(
        area,
        inside.flatMap((child) => topsOf(block, child)),
      ),
      ...holesIn(area, isInside).flatMap((area) => within(area, itself(block, id))),
    ]),
  ];
}

/** What a thing is made of wherever nothing else says it, if anybody has said so. */
function itself(block: Block, id: Id): OnTop[] {
  const { material, state } = block.thing(id);
  return madeOf({ material, state, dates: datesOf(block, id) });
}

function topsOfBall(block: Block, id: Id, ball: Body): OnTop[] {
  const dates = stretchOfBall(block, id, ball);
  const phases = ball.phases.flatMap(({ date, material, state }, at) => {
    const [from, to] = [date?.date ?? dates.from, ball.phases[at + 1]?.date?.date ?? dates.to];
    return madeOf({ material, state, dates: { from, to } });
  });
  const layers = block.maps(id).flatMap(({ life = block.thing(id).life, layers }) => {
    return layers.flatMap((layer) => topsOfLayer(layer, stretchOf(life, block.release.present)));
  });
  return within({ dates, widths: EVERY_WIDTH }, [...phases, ...layers]);
}

/** A layer is there from each key with an outline until the next one without any. Its state goes with the keys. */
function topsOfLayer({ material, state: usual, keys }: MapLayer, lasts: Stretch): OnTop[] {
  if (material === undefined) return [];
  const tops: OnTop[] = [];
  for (const [at, { date, state = usual, shapes }] of keys.entries()) {
    if (shapes.length === 0) continue;
    const dates = { from: date?.date ?? lasts.from, to: keys[at + 1]?.date?.date ?? lasts.to };
    const before = tops.at(-1);
    if (before?.state === state && before && compareDates(before.dates.to, dates.from) === 0) {
      tops[tops.length - 1] = { ...before, dates: { from: before.dates.from, to: dates.to } };
    } else {
      tops.push(...madeOf({ material, state, dates }));
    }
  }
  return tops;
}

/** Where a recipe says that nothing is there, or does not say what, there is no material to zoom into. */
function madeOf({
  material,
  state,
  dates,
}: Pick<OnTop, 'state' | 'dates'> & { readonly material?: string | undefined }): OnTop[] {
  if (material === undefined || material === NOTHING) return [];
  return [{ material, state, dates, widths: EVERY_WIDTH }];
}
