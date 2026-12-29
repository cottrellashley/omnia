import type { Catalogue, Precision } from '../../contract/processes.ts';
import type { SurveyRequest } from '../../contract/surveys.ts';
import type { View } from '../../contract/view.ts';
import { type Detail, depiction } from '../../engine/act/depiction.ts';
import { factAt, type ProcessPage, passage } from '../../engine/act/processes.ts';
import rules from '../../top/earth/processes.json' with { type: 'json' };

export const earthProcesses: Catalogue = rules;
const bands = ['Satellite', 'Plane', 'Bird'] as const;
interface Options extends Detail {
  readonly band?: (typeof bands)[number];
  /** Other resident pages for this field when playback crosses a page edge. */
  readonly through?: readonly ProcessPage[];
}

/** Adapter for a caller that already owns the View. An overlap can be assigned
 * explicitly by the projector. These guide widths never set the camera. */
export function changeFor(
  view: View,
  request: SurveyRequest,
  page: ProcessPage | undefined,
  precision: Precision,
  options: Options = {},
) {
  const { width, date } = view;
  if (!Number.isFinite(width) || width <= 0) throw new RangeError('Give a positive short side.');
  if (width > 1_900_000 || width < 0.5)
    return { handoff: width > 1_900_000 ? ('above' as const) : ('below' as const), view, request };
  const band = options.band ?? (width >= 40_000 ? 'Satellite' : width >= 5000 ? 'Plane' : 'Bird');
  const fact = factAt(request, view.release === request.release ? page : undefined, date, precision);
  if (!page || fact.state === 'pending') return { band, fact, draw: undefined, crossed: [], complete: false };
  const { from } = options;
  return {
    band,
    fact,
    draw: depiction(page, fact, width, bands.indexOf(band), date, options),
    ...(from ? passage(page, options.through ?? [], from, date) : { crossed: [], complete: true }),
  };
}
