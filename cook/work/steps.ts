import type { Outline } from '../../contract/shapes.ts';
import { stepsBetween } from '../globe/growth.ts';
import { type Cluster, gather, type HousesToGather } from '../ground/clusters.ts';
import { drawHeights, type HeightsToDraw } from '../ground/heights.ts';
import { type BuildingsToRaise, type Raised, raise } from '../ground/raise.ts';
import { drawKey } from '../map/drawing.ts';
import { cutPicture, type FoldedNow, foldSheet, type SheetToCut } from '../map/pictures.ts';
import { type CoarseTold, type PictureToTell, tellCoarsely } from '../outside/coarse-picture.ts';
import { type FromAfar, type LooksMade, makeLooks } from '../outside/looks.ts';
import type { PageFile } from '../page.ts';
import { type LaidOutSample, layOut } from '../specimen/lay-out.ts';
import type { SampleToLayOut } from '../specimen/page.ts';

/** Two keys of a layer that grows, and the pixels of the grids that show it on the way from one to the other. */
export interface Growth {
  readonly from: readonly Outline[];
  readonly to: readonly Outline[];
  /** How many pixels go a quarter of the way round the globe. */
  readonly pixels: number;
}

/**
 * The steps that take the cook its time. What a step gives follows from what it is given and from nothing else, so it
 * can be done on any processor, in any order, and never again while the recipes that it rests on stay as they are.
 */
export const STEPS = {
  'count keys': async ({ from, to, pixels }: Growth): Promise<Done<number>> => {
    return { gave: stepsBetween(from, to, Math.PI / 2 / pixels), files: [] };
  },
  'draw a key': async (key: Parameters<typeof drawKey>[0]): Promise<Done<Drawn>> => {
    const { drawn, files } = await drawKey(key);
    return { gave: drawn, files };
  },
  'draw heights': async (heights: HeightsToDraw): Promise<Done<Drawn>> => {
    const { drawn, files } = await drawHeights(heights);
    return { gave: drawn, files };
  },
  'cut a picture': async (sheet: SheetToCut): Promise<Done<Drawn>> => {
    const { drawn, files } = await cutPicture(sheet);
    return { gave: drawn, files };
  },
  'tell a picture coarsely': async (picture: PictureToTell): Promise<Done<CoarseTold>> => {
    return { gave: await tellCoarsely(picture), files: [] };
  },
  'fold a sheet': async (sheet: SheetToCut): Promise<Done<FoldedNow>> => {
    const { now, files } = await foldSheet(sheet);
    return { gave: now, files };
  },
  'look from afar': async (map: FromAfar): Promise<Done<LooksMade>> => {
    const { made, files } = await makeLooks(map);
    return { gave: made, files };
  },
  'gather clusters': async (houses: HousesToGather): Promise<Done<readonly Cluster[]>> => {
    return { gave: gather(houses), files: [] };
  },
  'raise buildings': async (buildings: BuildingsToRaise): Promise<Done<Raised>> => {
    return { gave: raise(buildings), files: [] };
  },
  'lay out a sample': async (sample: SampleToLayOut): Promise<Done<LaidOutSample>> => {
    const { laidOut, files } = await layOut(sample);
    return { gave: laidOut, files };
  },
};

type Drawn = Awaited<ReturnType<typeof drawKey>>['drawn'];

/** What a step gives: an answer in plain data, and the files of the pages that it made. */
export interface Done<Gave> {
  readonly gave: Gave;
  readonly files: readonly PageFile[];
}

export type StepName = keyof typeof STEPS;
export type Given<Name extends StepName> = Parameters<(typeof STEPS)[Name]>[0];
export type Gave<Name extends StepName> = Awaited<ReturnType<(typeof STEPS)[Name]>>['gave'];

export function doStep<Name extends StepName>(name: Name, given: Given<Name>): Promise<Done<Gave<Name>>> {
  const step = STEPS[name] as (given: Given<Name>) => Promise<Done<Gave<Name>>>;
  return step(given);
}
