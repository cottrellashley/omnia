import { type Air, airBetween, CLEAR_AIR, THICK_AIR } from './air.ts';
import bandedGasCode from './banded-gas.wgsl?raw';
import bareRockCode from './bare-rock.wgsl?raw';
import cloudsCode from './clouds.wgsl?raw';
import dustCode from './dust.wgsl?raw';
import heightsCode from './heights.wgsl?raw';
import iceCode from './ice.wgsl?raw';
import landCode from './land.wgsl?raw';
import moltenCode from './molten.wgsl?raw';
import plainCode from './plain.wgsl?raw';
import plainsCode from './plains.wgsl?raw';
import seaCode from './sea.wgsl?raw';
import skinCode from './skin.wgsl?raw';
import starCode from './star.wgsl?raw';

interface Look {
  /**
   * One function in a file of its own: `sea` stands in `sea.wgsl`, and `bare rock` in `bare-rock.wgsl` as `bare_rock`. It
   * is given a spot of a thing, and says what the ground is like there.
   */
  readonly code: string;
  /** The air round a body that looks like this. */
  readonly air?: Air;
}

/** The standard looks, by the names that recipes give them. */
const LOOKS: Readonly<Record<string, Look>> = {
  // The first one stands in for every look that the kit does not have.
  plain: { code: plainCode },
  sea: { code: seaCode, air: CLEAR_AIR },
  land: { code: landCode, air: CLEAR_AIR },
  ice: { code: iceCode },
  'bare rock': { code: bareRockCode },
  molten: { code: moltenCode, air: THICK_AIR },
  star: { code: starCode },
  'banded gas': { code: bandedGasCode },
  plains: { code: plainsCode },
  heights: { code: heightsCode },
  dust: { code: dustCode },
};

const NAMES = Object.keys(LOOKS);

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

/** The files of all looks, and the function that asks the right one. A shader that uses them needs the noise as well. */
export function piecesOfLooks(): readonly { readonly file: string; readonly code: string }[] {
  const looks = Object.entries(LOOKS).map(([name, { code }]) => {
    return { file: `kit/looks/${name.replaceAll(' ', '-')}.wgsl`, code };
  });
  const cases = NAMES.map(
    (name, number) => `    case ${number}: { return ${name.replaceAll(' ', '_')}(spot); }`,
  );
  const code = `
fn skin_of(look: u32, spot: Spot) -> Skin {
  switch look {
${cases.slice(1).join('\n')}
    default: { return plain(spot); }
  }
}
`;
  return [
    { file: 'kit/looks/skin.wgsl', code: skinCode },
    { file: 'kit/looks/clouds.wgsl', code: cloudsCode },
    ...looks,
    { file: 'kit/looks/looks.ts', code },
  ];
}
