import type { BuildingForm } from '../../contract/building-form.ts';
import type { Stays } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { PageName, StaysHeader } from '../../contract/pages.ts';
import type { View } from '../../contract/view.ts';

/** The small part of a picture that tells which stays may show. */
export interface StaysInView {
  readonly page: PageName;
  readonly of: Id;
  /** How long one metre is in the picture. The radius includes the page's base height. */
  readonly metre: number;
  readonly radius: number;
  /** The last date reached in this page, or -1 before the first. */
  readonly reached: number;
  /** The least size step to draw, and the size in the picture at which a stay begins to show. */
  readonly least: number;
  readonly comesOut: number;
}

/**
 * A stage in the page can draw from the same room as the worker. A page comes once, as it enters that room.
 * Only names and the parts of the plan that change come with the view. Drop a page when it goes out, and
 * drop all of them when the worker ends. A fetched page alone says nothing about what is there now.
 */
export type StayEvent =
  | {
      readonly page: PageName;
      readonly header: StaysHeader;
      readonly stays: Stays;
      readonly forms: readonly BuildingForm[];
    }
  | { readonly evicted: PageName }
  | { readonly reset: true }
  | { readonly view: View; readonly shown: readonly StaysInView[] };

export type HearStays = (event: StayEvent) => void;
