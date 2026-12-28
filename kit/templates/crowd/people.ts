import {
  block,
  type Colour,
  colourOf,
  type Face,
  type Limb,
  level,
  mirrored,
  sides,
  swinging,
} from './shapes.ts';

/* People on foot, and the lamps of a street. */

const HAIR: Colour = [0.06, 0.03, 0.018];
const SKIN: Colour = [0.42, 0.24, 0.16];
const CLOTH: Colour = [0.0045, 0.006, 0.012];

/** Two blocks: legs, and a coat of the person's own up to the hair. */
export function personFromAfar(): readonly Face[] {
  return [
    ...sides(level([-0.2, 0.2, -0.13, 0.1], 0), level([-0.2, 0.2, -0.13, 0.1], 0.8), CLOTH),
    ...block([-0.24, 0.24, -0.14, 0.14], [0.8, 1.7], 'own', { high: [-0.11, 0.11, -0.09, 0.09], top: HAIR }),
  ];
}

/** Three blocks: legs, a coat of the person's own and a head. */
export function personInAStreet(): readonly Face[] {
  return [
    ...block([-0.2, 0.2, -0.13, 0.1], [0, 0.82], CLOTH),
    ...block([-0.24, 0.24, -0.14, 0.14], [0.8, 1.46], 'own', { high: [-0.19, 0.19, -0.09, 0.09] }),
    ...block([-0.1, 0.1, -0.1, 0.12], [1.48, 1.74], HAIR, { high: [-0.07, 0.07, -0.07, 0.09] }),
  ];
}

/** Close by the legs and the arms swing. */
export function personCloseBy(): readonly Face[] {
  const limb = (which: Limb, faces: readonly Face[]) => swinging(which, faces);
  const leg = [
    ...block([0.03, 0.17, -0.08, 0.08], [0.06, 0.86], CLOTH, { high: [0.01, 0.19, -0.1, 0.1] }),
    ...block([0.04, 0.16, -0.08, 0.18], [0, 0.09], HAIR),
  ];
  const arm = [
    ...block([0.24, 0.33, -0.05, 0.05], [0.8, 1.42], 'own', { high: [0.2, 0.31, -0.06, 0.06] }),
    ...block([0.25, 0.32, -0.04, 0.04], [0.72, 0.8], SKIN),
  ];
  return [
    ...limb('right leg', leg),
    ...limb('left leg', mirrored(leg)),
    ...limb('right arm', arm),
    ...limb('left arm', mirrored(arm)),
    ...block([-0.17, 0.17, -0.11, 0.11], [0.8, 1.3], 'own', { high: [-0.23, 0.23, -0.12, 0.12] }),
    ...block([-0.23, 0.23, -0.12, 0.12], [1.3, 1.46], 'own', { high: [-0.08, 0.08, -0.07, 0.07] }),
    ...block([-0.045, 0.045, -0.04, 0.05], [1.44, 1.53], SKIN),
    ...block([-0.075, 0.075, -0.05, 0.1], [1.51, 1.66], SKIN, { high: [-0.085, 0.085, -0.06, 0.1] }),
    ...block([-0.09, 0.09, -0.105, 0.06], [1.56, 1.7], HAIR, { high: [-0.095, 0.095, -0.1, 0.1] }),
    ...block([-0.095, 0.095, -0.1, 0.1], [1.7, 1.76], HAIR, { high: [-0.055, 0.055, -0.06, 0.06] }),
  ];
}

const POST = colourOf('#5a5c5a');

/** A post with an arm that reaches out over the street, to its left. */
export function streetLamp(): readonly Face[] {
  return [
    ...block([-0.09, 0.09, -0.09, 0.09], [0, 8.2], POST, { high: [-0.05, 0.05, -0.05, 0.05] }),
    ...block([-1.9, 0, -0.05, 0.05], [8.1, 8.22], POST),
    ...block([-2.05, -1.35, -0.16, 0.16], [7.98, 8.14], 'white lamp'),
  ];
}

/** The post, and the lamp on its arm. */
export function streetLampFromAfar(): readonly Face[] {
  const foot = level([-0.09, 0.09, -0.09, 0.09], 0);
  return [
    ...sides(foot, level([-0.06, 0.06, -0.06, 0.06], 8.2), POST),
    ...block([-2.05, 0, -0.12, 0.12], [8, 8.16], 'white lamp'),
  ];
}
