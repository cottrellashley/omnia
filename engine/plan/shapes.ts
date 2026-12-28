import type { BuildingFace } from '../../contract/building-form.ts';
import type { Offset } from '../../contract/plane.ts';

/*
 * What stands on the ground, for whoever asks what a line meets there. The chip draws the same out of the same bytes.
 *
 * All of it is told in metres from the place of the stay: to the right of the way that it faces, ahead of it, and up.
 */

/** What stands in one row of a page. */
export type ShapeOnGround = { readonly building: BuildingToMeet } | { readonly cover: CoverToMeet };

export interface BuildingToMeet {
  /** Flat pieces, their corners leftward for somebody who stands outside. */
  readonly faces: readonly BuildingFace[];
  /** What is seen at a spot of one of them, by its place in that list. */
  partAt(face: number, spot: readonly [right: number, ahead: number, up: number]): PartOfBuilding;
}

/**
 * What is seen of a building at a spot: its wall or its roof, by the name of its look, or a part that every town draws in
 * its own manner, such as the pane of a window.
 */
export type PartOfBuilding =
  | { readonly walls: string }
  | { readonly roof: string }
  | { readonly part: PartName };

export type PartName = 'pane' | 'rim' | 'unit' | 'tank';

/** A piece of what covers the ground. */
export interface CoverToMeet {
  /** Which layer of its ground it belongs to, counted from the lowest. The highest one is seen. */
  readonly layer: number;
  /** The line round it, or the one through the middle of a way. */
  readonly line: readonly Offset[];
  /** How wide a way is. Its ends are round. */
  readonly width?: number;
}
