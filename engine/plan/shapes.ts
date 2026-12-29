import type { BuildingFace } from '../../contract/building-form.ts';
import type { Offset } from '../../contract/plane.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { YearSeen } from './plan.ts';

/*
 * What stands on the ground, for whoever asks what a line meets there. The chip draws the same out of the same bytes.
 *
 * All of it is told in metres from the place of the stay: to the right of the way that it faces, ahead of it, and up.
 */

/** What stands in one row of a page. */
export type ShapeOnGround =
  { readonly building: BuildingToMeet } | { readonly cover: CoverToMeet } | { readonly crowd: CrowdToMeet };

/** A house, or a stretch of a bridge. */
export interface BuildingToMeet {
  /** Whether its dates tell when the house goes up and comes down. */
  readonly isDated?: boolean;
  /** Flat pieces, their corners leftward for somebody who stands outside. */
  readonly faces: readonly Pick<BuildingFace, 'corners'>[];
  /** What is seen at a spot of one of them, by its place in that list. */
  partAt(face: number, spot: readonly [right: number, ahead: number, up: number]): PartOfBuilding;
}

/**
 * What is seen of a building at a spot: its wall or its roof, by the name of its look, or a part that every town draws in
 * its own manner, such as the pane of a window.
 */
export type PartOfBuilding =
  | ({ readonly walls: string } & Coloured)
  | ({ readonly roof: string } & Coloured)
  | { readonly part: PartName };

/** The colour of a wall or of a roof: as light, and as the number that its page has for it. */
interface Coloured {
  readonly colour: ThrownBack;
  readonly dye: number;
}

/** How much of the light a surface throws back, each from 0 to 1. */
export type ThrownBack = readonly [red: number, green: number, blue: number];

export type PartName =
  | 'pane'
  | 'rim'
  | 'unit'
  | 'tank'
  | 'leaf'
  | 'bark'
  | 'paint'
  | 'tyre'
  | 'hull'
  | 'sail'
  | 'cloth'
  | 'skin'
  | 'hair'
  | 'leather'
  | 'roadway'
  | 'stonework'
  | 'beam'
  | 'timber'
  | 'needle'
  | 'blade'
  | 'frond'
  | 'moss'
  | 'spine';

/** A piece of what covers the ground. */
export interface CoverToMeet {
  /** Which layer of its ground it belongs to, counted from the lowest. The highest one is seen. */
  readonly layer: number;
  /** The line round it, or the one through the middle of a way. */
  readonly line: readonly Offset[];
  /** How wide a way is. Its ends are round. */
  readonly width?: number;
}

/** Trees, or all who stand or go along a line. There are many in a row, and the clock says where each of them is. */
export interface CrowdToMeet {
  /** The first thing that a line of sight meets of any of them. */
  metBy(line: LineAtStay, when: WhenMet): MetOfCrowd | undefined;
}

/** A line of sight as it is told from the place of a stay. */
export interface LineAtStay {
  /** Where it goes through the middle of the picture, and the way along it to the eye. That way is 1 long. */
  readonly at: Vector;
  readonly toEye: Vector;
  /** The way to the right in the picture, 1 long. The leaves of a tree lie by that. */
  readonly right: Vector;
}

export interface WhenMet {
  readonly date: ExactDate;
  /** How far the place of the stay lies from the middle of its ball, in metres. The ground falls away to every side. */
  readonly radius: number;
  /** Whoever goes faster than this, in metres a second, is gone before anybody has come near, and is not met. */
  readonly fastest: number;
  /** What the year does there to all that grows. Without it, everything stands as it does at its best. */
  readonly year?: YearSeen | undefined;
}

export interface MetOfCrowd {
  /** How far before the middle of the picture it lies, toward the eye. */
  readonly nearer: number;
  /** The way out of its surface, 1 long. */
  readonly out: Vector;
  readonly part: PartName;
}

type Vector = readonly [right: number, ahead: number, up: number];
