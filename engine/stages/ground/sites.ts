import { ELEVATION, LOCAL_ELEVATION, SURVEY_COVER } from '../../../kit/shaders/pieces.ts';
import buildingSite from './building-site.wgsl?raw';
import noSurvey from './no-survey.wgsl?raw';
import treeSite from './tree-site.wgsl?raw';

export const NO_SURVEY = { file: 'engine/stages/ground/no-survey.wgsl', code: noSurvey };

const sites = {
  buildings: { file: 'engine/stages/ground/building-site.wgsl', code: buildingSite },
  trees: { file: 'engine/stages/ground/tree-site.wgsl', code: treeSite },
  cover: SURVEY_COVER,
};

/** Choose before shader compilation so a world without heights needs no survey code or bindings. */
export function sitePieces(kind: keyof typeof sites, elevation: readonly GPUBindGroupEntry[]) {
  if (elevation.length === 0) return [NO_SURVEY];
  const heights = elevation.some(({ binding }) => binding === 23) ? ELEVATION : LOCAL_ELEVATION;
  return [...heights, sites[kind]];
}
