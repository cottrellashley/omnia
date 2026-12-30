import {
  AIR_BEFORE_OXYGEN,
  AIR_FULL_OF_SMOKE,
  type Air,
  airBetween,
  CLEAR_AIR,
  DEEP_HAZE,
  DUSTY_AIR,
  FUMES,
  HAZE_OVER_CLOUD,
  THICK_AIR,
} from './air.ts';
import bandedGasCode from './banded-gas.wgsl?raw';
import bareLandCode from './bare-land.wgsl?raw';
import bareRockCode from './bare-rock.wgsl?raw';
import blueGasCode from './blue-gas.wgsl?raw';
import burningSkyCode from './burning-sky.wgsl?raw';
import coolingCrustCode from './cooling-crust.wgsl?raw';
import driftIceCode from './drift-ice.wgsl?raw';
import dustCode from './dust.wgsl?raw';
import glowingCloudCode from './glowing-cloud.wgsl?raw';
import grainsCode from './grains.wgsl?raw';
import greenSeaCode from './green-sea.wgsl?raw';
import greyIceCode from './grey-ice.wgsl?raw';
import hazyGasCode from './hazy-gas.wgsl?raw';
import heightsCode from './heights.wgsl?raw';
import iceCode from './ice.wgsl?raw';
import landCode from './land.wgsl?raw';
import mildLandCode from './mild-land.wgsl?raw';
import moltenCode from './molten.wgsl?raw';
import orangeHazeCode from './orange-haze.wgsl?raw';
import paleGasCode from './pale-gas.wgsl?raw';
import plainCode from './plain.wgsl?raw';
import plainsCode from './plains.wgsl?raw';
import redDustCode from './red-dust.wgsl?raw';
import seaCode from './sea.wgsl?raw';
import seaUnderSmokeCode from './sea-under-smoke.wgsl?raw';
import shallowSeaCode from './shallow-sea.wgsl?raw';
import skinCode from './skin.wgsl?raw';
import smokeCode from './smoke.wgsl?raw';
import starCode from './star.wgsl?raw';
import sulphurCode from './sulphur.wgsl?raw';
import { SURFACE_LOOKS } from './surface-looks.ts';
import thickCloudCode from './thick-cloud.wgsl?raw';
import type { Colour } from './warmth.ts';
import whiteCloudCode from './white-cloud.wgsl?raw';
import youngStarCode from './young-star.wgsl?raw';

interface Look {
  /**
   * One function in a file of its own: `sea` stands in `sea.wgsl`, and `bare rock` in `bare-rock.wgsl` as `bare_rock`. It
   * returns a skin at a spot, or the parameters of a shared family of skins.
   */
  readonly code: string;
  /** Variants with the same sampling function choose only its parameters in the switch. */
  readonly family?: 'land' | 'water';
  /** The look whose file that function needs beside its own, because the two are the same but for a number. */
  readonly on?: string;
  /** The air round a body that looks like this. */
  readonly air?: Air;
  /** How much steeper its hills are told, beside those of the land under clear air. Without it, as much. */
  readonly hills?: number;
  /** Set where such a body has no ground: what is seen of it is light, gas or cloud. So it is never drawn in ink. */
  readonly groundless?: true;
  /** What goes on below the finest pixel of a map of such a body: one of the patterns in `grains.wgsl`. */
  readonly grain?: 'struck' | 'cracked' | 'rough' | 'cloudy';
  /** How strong that is. Without it, 1. */
  readonly grained?: number;
  /**
   * How far the coast of such ground reaches past its outline in a map, at most, in radii of its body. A map of an old age
   * tells a coast by a corner every hundred kilometres or two, and this gives it bays and capes between those. Without it a
   * map is taken at its word.
   */
  readonly frayed?: number;
  /** Whether plants grow on its land. Then the colours in a picture of it are told fuller than they are. */
  readonly living?: boolean;
  /** Set where it shows how warm and how wet each place is, by the maps of a climate. */
  readonly climate?: true;
  /**
   * Set where the first picture of a visit may show it. A chip that has never seen the shaders builds these looks and the
   * plain one alone before that picture, because each more would keep it waiting. The others follow behind the pictures.
   */
  readonly comesFirst?: true;
  /** Its colour from so far off that nothing else of it is seen. The most of the three is 1, as a mark is always bright. */
  readonly afar: Colour;
}

/** The colour of what is no body, and of a look that the kit does not have. */
export const PALE: Colour = [0.78, 0.88, 1];

/** How much steeper hills are told where nothing veils them, and where thin air with dust in it does. */
const [BARE, DUSTY] = [0.06, 0.1] as const;

/** The coasts of land and of shallows. The two differ, so that no shelf runs along its shore like a second line. */
const [OLD_SHORE, SHORE, SHELF] = [0.02, 0.009, 0.022] as const;

/** The standard looks, by the names that recipes give them. */
const LOOKS: Readonly<Record<string, Look>> = {
  // The first one stands in for every look that the kit does not have.
  plain: { code: plainCode, afar: PALE },
  sea: {
    code: seaCode,
    family: 'water',
    air: CLEAR_AIR,
    living: true,
    comesFirst: true,
    afar: [0.3, 0.55, 1],
  },
  land: {
    code: landCode,
    family: 'land',
    air: CLEAR_AIR,
    living: true,
    climate: true,
    comesFirst: true,
    afar: [1, 0.86, 0.52],
  },
  ice: { code: iceCode, hills: BARE, grain: 'cracked', comesFirst: true, afar: [0.84, 0.94, 1] },
  'bare rock': { code: bareRockCode, hills: BARE, grain: 'struck', afar: [1, 0.93, 0.86] },
  molten: { code: moltenCode, air: THICK_AIR, afar: [1, 0.4, 0.14] },
  // One that gives light has the colour of that.
  star: { code: starCode, groundless: true, comesFirst: true, afar: [1, 0.9, 0.75] },
  'banded gas': { code: bandedGasCode, groundless: true, grain: 'cloudy', afar: [1, 0.78, 0.52] },
  plains: { code: plainsCode, afar: [1, 0.74, 0.5] },
  heights: { code: heightsCode, afar: [1, 0.68, 0.48] },
  dust: { code: dustCode, afar: [1, 0.8, 0.56] },
  'red dust': {
    code: redDustCode,
    air: DUSTY_AIR,
    hills: DUSTY,
    grain: 'struck',
    grained: 0.6,
    afar: [1, 0.59, 0.34],
  },
  'pale gas': { code: paleGasCode, groundless: true, grain: 'cloudy', afar: [1, 0.85, 0.6] },
  'blue gas': { code: blueGasCode, groundless: true, grain: 'cloudy', afar: [0.36, 0.67, 1] },
  'hazy gas': { code: hazyGasCode, groundless: true, grain: 'cloudy', afar: [0.64, 0.95, 1] },
  'thick cloud': { code: thickCloudCode, groundless: true, air: HAZE_OVER_CLOUD, afar: [1, 0.88, 0.64] },
  'orange haze': { code: orangeHazeCode, groundless: true, air: DEEP_HAZE, afar: [1, 0.65, 0.31] },
  sulphur: { code: sulphurCode, hills: BARE, grain: 'rough', afar: [1, 0.83, 0.5] },
  'bare land': {
    code: bareLandCode,
    family: 'land',
    on: 'land',
    air: CLEAR_AIR,
    climate: true,
    frayed: OLD_SHORE,
    afar: [1, 0.8, 0.6],
  },
  'young star': { code: youngStarCode, groundless: true, on: 'star', afar: [1, 0.76, 0.5] },
  'shallow sea': {
    code: shallowSeaCode,
    family: 'water',
    on: 'sea',
    air: CLEAR_AIR,
    frayed: SHELF,
    afar: [0.3, 0.86, 1],
  },
  'grey ice': { code: greyIceCode, on: 'bare rock', hills: BARE, grain: 'struck', afar: [1, 0.97, 0.94] },
  'mild land': {
    code: mildLandCode,
    family: 'land',
    on: 'land',
    air: CLEAR_AIR,
    living: true,
    climate: true,
    frayed: SHORE,
    afar: [1, 0.86, 0.52],
  },
  'drift ice': { code: driftIceCode, hills: BARE, grain: 'cracked', afar: [0.84, 0.94, 1] },
  'glowing cloud': {
    code: glowingCloudCode,
    on: 'molten',
    groundless: true,
    air: THICK_AIR,
    afar: [1, 0.5, 0.25],
  },
  'cooling crust': {
    code: coolingCrustCode,
    on: 'molten',
    air: FUMES,
    grain: 'rough',
    afar: [1, 0.78, 0.72],
  },
  'white cloud': { code: whiteCloudCode, groundless: true, air: HAZE_OVER_CLOUD, afar: [1, 1, 1] },
  'green sea': { code: greenSeaCode, on: 'sea', air: AIR_BEFORE_OXYGEN, afar: [0.74, 1, 1] },
  'burning sky': { code: burningSkyCode, on: 'molten', groundless: true, afar: [1, 0.36, 0.1] },
  smoke: { code: smokeCode, groundless: true, afar: [1, 0.78, 0.6] },
  'sea under smoke': {
    code: seaUnderSmokeCode,
    family: 'water',
    on: 'sea',
    air: AIR_FULL_OF_SMOKE,
    living: true,
    afar: [1, 0.8, 0.62],
  },
  ...SURFACE_LOOKS,
};

const NAMES = Object.keys(LOOKS);

/** The looks that a chip builds before the first picture of a visit. */
export const FIRST_LOOKS: readonly string[] = NAMES.filter((name) => LOOKS[name]?.comesFirst);

/** The number that shaders know a look by. One that the kit does not have shows as the plain one. */
export function numberOfLook(name: string): number {
  return Math.max(0, NAMES.indexOf(name));
}

/** The air round a body with a look, where there is any. It may be on its way there from another look. */
export function airRound(
  look: string,
  from?: { readonly look: string; readonly gone: number },
): Air | undefined {
  const air = LOOKS[look]?.air;
  return from ? airBetween(LOOKS[from.look]?.air, air, from.gone) : air;
}

/** How much steeper the hills of a body with a look are told, beside those of the land under clear air. */
export function hillsOf(name: string): number {
  return LOOKS[name]?.hills ?? 1;
}

/** Whether a body with a look has a ground, which can be drawn. */
export function hasGround(name: string): boolean {
  return !LOOKS[name]?.groundless;
}

/** Whether plants grow on the land of a body with a look. */
export function isLiving(name: string): boolean {
  return LOOKS[name]?.living ?? false;
}

/** Whether a look shows how warm and how wet each place is. */
export function showsClimate(name: string): boolean {
  return LOOKS[name]?.climate ?? false;
}

/** The colour of a look from very far off. */
export function colourOfLook(name: string): Colour {
  return LOOKS[name]?.afar ?? PALE;
}

/**
 * The files of looks, and the function that asks the right one. A shader that uses them needs the noise as well. Given
 * some names, it holds those looks only, and shows every other one as the plain one.
 */
export function piecesOfLooks(
  only: readonly string[] = NAMES,
): readonly { readonly file: string; readonly code: string }[] {
  const needed = new Set([...only, ...only.map((name) => LOOKS[name]?.on)]);
  const looks = Object.entries(LOOKS).filter(([name], number) => number === 0 || needed.has(name));
  // SwiftShader inlines the full sampling routine at each call site. The pictured
  // close view needs skin_of several times. Choose the palette first so the land
  // and water routines occur once each, even with every variant enabled.
  const land = looks.some(([, look]) => look.family === 'land');
  const water = looks.some(([, look]) => look.family === 'water');
  const parameters = [
    ...(land ? ['  var ground_style: GroundStyle;'] : []),
    ...(water ? ['  var water_style: Water;'] : []),
    ...(land && water ? ['  var wet = false;'] : []),
  ];
  const cases = looks.map(([name, { family }]) => {
    const fn = name.replaceAll(' ', '_');
    const use =
      family === 'land'
        ? `ground_style = ${fn}();`
        : family === 'water'
          ? `water_style = ${fn}();${land ? ' wet = true;' : ''}`
          : `return ${fn}(spot);`;
    return `    case ${numberOfLook(name)}: { ${use} }`;
  });
  const sample = [
    ...(water && land ? ['  if wet { return sea_with(spot, water_style); }'] : []),
    ...(water && !land ? ['  return sea_with(spot, water_style);'] : []),
    ...(land ? ['  return land_under(spot, ground_style.covering, ground_style.polar_cold);'] : []),
  ];
  // Those that share a pattern share a case, so that a chip builds each pattern once.
  const grains = [...new Set(looks.flatMap(([, { grain }]) => grain ?? []))].map((grain) => {
    const numbers = looks.filter(([, look]) => look.grain === grain).map(([name]) => numberOfLook(name));
    return `    case ${numbers.join(', ')}: { return ${grain}_grain(spot, mapped); }`;
  });
  const much = looks.flatMap(([name, { grained }]) => {
    return grained === undefined ? [] : [`    case ${numberOfLook(name)}: { return ${grained}; }`];
  });
  const coasts = looks.flatMap(([name, { frayed }]) => {
    return frayed === undefined ? [] : [`    case ${numberOfLook(name)}: { return ${frayed}; }`];
  });
  const patterns = `
fn frayed_by(look: u32) -> f32 {
  switch look {
${coasts.join('\n')}
    default: { return 0; }
  }
}
fn much_of_pattern(look: u32) -> f32 {
  switch look {
${much.join('\n')}
    default: { return 1; }
  }
}
fn pattern_of(look: u32, spot: Spot, mapped: f32) -> vec4f {
  switch look {
${grains.join('\n')}
    default: { return vec4f(0); }
  }
}
`;
  const code = `
fn skin_of(look: u32, spot: Spot) -> Skin {
${parameters.join('\n')}
  switch look {
${cases.slice(1).join('\n')}
    default: { return plain(spot); }
  }
${sample.join('\n')}
}
`;
  return [
    { file: 'kit/looks/skin.wgsl', code: skinCode },
    { file: 'kit/looks/grains.wgsl', code: grainsCode },
    ...looks.map(([name, { code }]) => ({ file: `kit/looks/${name.replaceAll(' ', '-')}.wgsl`, code })),
    { file: 'kit/looks/looks.ts', code: patterns },
    { file: 'kit/looks/looks.ts', code },
  ];
}
