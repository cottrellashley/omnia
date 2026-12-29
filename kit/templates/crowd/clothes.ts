import { FELT, LINEN, STRAW } from './hats.ts';
import type { Looks } from './people.ts';
import { type Colour, colourOf } from './shapes.ts';

/* What people wear in a street, in one age and another. */

const BLACK: Colour = [0.011, 0.01, 0.012];
const DENIM: Colour = [0.022, 0.036, 0.075];
const LEATHER: Colour = [0.05, 0.026, 0.014];
/** How the people of a street look today, from the lightest skin to the darkest. */
export const TODAY: readonly Looks[] = [
  {
    skin: [0.5, 0.3, 0.21],
    hair: [0.36, 0.24, 0.11],
    legs: DENIM,
    shoes: LEATHER,
    wears: 'jacket',
    bag: BLACK,
  },
  {
    skin: [0.47, 0.27, 0.18],
    hair: [0.09, 0.042, 0.022],
    hasLongHair: true,
    legs: BLACK,
    shoes: BLACK,
    wears: 'coat',
  },
  {
    skin: [0.42, 0.24, 0.16],
    hair: [0.34, 0.33, 0.32],
    legs: [0.1, 0.1, 0.11],
    shoes: BLACK,
    wears: 'jacket',
  },
  {
    skin: [0.36, 0.2, 0.12],
    hair: BLACK,
    legs: BLACK,
    shoes: [0.55, 0.54, 0.52],
    wears: 'jacket',
    bag: LEATHER,
  },
  {
    skin: [0.27, 0.14, 0.08],
    hair: BLACK,
    hasLongHair: true,
    legs: [0.25, 0.13, 0.075],
    shoes: LEATHER,
    wears: 'dress',
  },
  { skin: [0.15, 0.072, 0.042], hair: BLACK, legs: [0.32, 0.25, 0.17], shoes: LEATHER, wears: 'jacket' },
  { skin: [0.1, 0.048, 0.03], hair: BLACK, legs: DENIM, shoes: [0.5, 0.49, 0.47], wears: 'coat' },
];
/** The colours of what they wear. */
export const COATS_TODAY = [
  [0.02, 0.02, 0.025],
  [0.04, 0.05, 0.09],
  [0.12, 0.12, 0.13],
  [0.45, 0.44, 0.42],
  [0.2, 0.03, 0.03],
  [0.05, 0.09, 0.06],
  [0.3, 0.24, 0.16],
  [0.62, 0.61, 0.59],
  [0.03, 0.035, 0.04],
  [0.1, 0.14, 0.24],
  [0.42, 0.26, 0.04],
] as const satisfies readonly Colour[];
/** The shapes are 1.65 m high, and the people up to 1.88 m. */
export const TALL = [1.05, 1, 1.09, 1.03, 1.12, 1.01, 1.07, 1.14] as const;

const PALE: Colour = [0.46, 0.28, 0.2];
const FAIR: Colour = [0.42, 0.25, 0.17];
const BROWN: Colour = [0.12, 0.058, 0.035];
const DARK: Colour = [0.085, 0.041, 0.026];
const FAWN: Colour = [0.11, 0.058, 0.03];
const GREY: Colour = [0.3, 0.29, 0.28];
const WOOL = colourOf('#8c8577');
const HOSE = colourOf('#b9b1a0');

/** Breeches with stockings under them, and gowns down to the ground. */
export const BREECHES_AND_GOWNS: readonly Looks[] = [
  {
    skin: FAIR,
    hair: FAWN,
    hasLongHair: true,
    legs: colourOf('#4a3d31'),
    stockings: HOSE,
    shoes: BLACK,
    wears: 'coat',
    hat: { sort: 'broad', paint: FELT },
  },
  {
    skin: PALE,
    hair: FAWN,
    legs: BLACK,
    shoes: BLACK,
    wears: 'gown',
    hat: { sort: 'scarf', paint: LINEN },
    shawl: LINEN,
  },
  {
    skin: BROWN,
    hair: BLACK,
    legs: colourOf('#6b5a45'),
    stockings: WOOL,
    shoes: LEATHER,
    wears: 'jacket',
    hat: { sort: 'broad', paint: colourOf('#5a4a3a') },
  },
  {
    skin: FAIR,
    hair: GREY,
    legs: colourOf('#33373f'),
    stockings: HOSE,
    shoes: BLACK,
    wears: 'coat',
    hat: { sort: 'three corners', paint: FELT },
  },
  {
    skin: DARK,
    hair: BLACK,
    legs: BLACK,
    shoes: LEATHER,
    wears: 'gown',
    hat: { sort: 'scarf', paint: colourOf('#a8472f') },
  },
  {
    skin: PALE,
    hair: [0.09, 0.045, 0.025],
    legs: colourOf('#7b6a50'),
    stockings: LINEN,
    shoes: LEATHER,
    wears: 'jacket',
    hat: { sort: 'three corners', paint: colourOf('#3b322b') },
  },
  {
    skin: PALE,
    hair: [0.2, 0.1, 0.05],
    legs: BLACK,
    shoes: BLACK,
    wears: 'gown',
    hat: { sort: 'straw', paint: STRAW },
    shawl: colourOf('#7d6b58'),
  },
];
export const COATS_OF_WOOL = [
  colourOf('#5b4a3a'),
  colourOf('#3c4350'),
  colourOf('#6f3b2c'),
  colourOf('#8b7c62'),
  colourOf('#46503f'),
  colourOf('#2e2a29'),
  colourOf('#a39479'),
  colourOf('#4f5f72'),
  colourOf('#7a5a3c'),
  colourOf('#5d2f33'),
  colourOf('#77756d'),
] as const satisfies readonly Colour[];

/** Long trousers and wide skirts. */
export const TALL_HATS_AND_BONNETS: readonly Looks[] = [
  {
    skin: PALE,
    hair: FAWN,
    legs: colourOf('#55534f'),
    shoes: BLACK,
    wears: 'coat',
    hat: { sort: 'tall', paint: BLACK },
  },
  {
    skin: PALE,
    hair: [0.09, 0.045, 0.025],
    legs: BLACK,
    shoes: BLACK,
    wears: 'hoop',
    hat: { sort: 'bonnet', paint: colourOf('#c8b48c') },
    shawl: colourOf('#7b3a30'),
  },
  {
    skin: FAIR,
    hair: [0.09, 0.045, 0.025],
    legs: colourOf('#6d6455'),
    shoes: LEATHER,
    wears: 'jacket',
    hat: { sort: 'cap', paint: colourOf('#3f3a36') },
  },
  {
    skin: FAIR,
    hair: FAWN,
    legs: BLACK,
    shoes: BLACK,
    wears: 'gown',
    hat: { sort: 'scarf', paint: colourOf('#6b6a66') },
    shawl: colourOf('#5f5a52'),
  },
  {
    skin: PALE,
    hair: GREY,
    legs: colourOf('#3a3a3c'),
    shoes: BLACK,
    wears: 'jacket',
    hat: { sort: 'round', paint: BLACK },
  },
  {
    skin: DARK,
    hair: BLACK,
    legs: colourOf('#5c5347'),
    shoes: LEATHER,
    wears: 'jacket',
    hat: { sort: 'cap', paint: colourOf('#51463a') },
  },
  {
    skin: PALE,
    hair: [0.2, 0.1, 0.05],
    legs: BLACK,
    shoes: BLACK,
    wears: 'gown',
    hat: { sort: 'straw', paint: STRAW },
  },
  {
    skin: BROWN,
    hair: BLACK,
    legs: BLACK,
    shoes: BLACK,
    wears: 'gown',
    hat: { sort: 'bonnet', paint: colourOf('#8a8072') },
    shawl: colourOf('#3f4c5c'),
  },
];
export const COATS_OF_BLACK = [
  colourOf('#262427'),
  colourOf('#3a3b45'),
  colourOf('#4b3c33'),
  colourOf('#2c3440'),
  colourOf('#5c574f'),
  colourOf('#1e1d1f'),
  colourOf('#5a2f35'),
  colourOf('#3f4a41'),
  colourOf('#7c7468'),
  colourOf('#4d5a6e'),
  colourOf('#8e7f6a'),
] as const satisfies readonly Colour[];

/** Suits, and coats and dresses that come down to the knee. */
export const SOFT_HATS: readonly Looks[] = [
  {
    skin: PALE,
    hair: [0.09, 0.045, 0.025],
    legs: colourOf('#4b4a4c'),
    shoes: BLACK,
    wears: 'coat',
    hat: { sort: 'soft', paint: colourOf('#4a4540') },
  },
  {
    skin: PALE,
    hair: FAWN,
    legs: colourOf('#b08a70'),
    shoes: BLACK,
    wears: 'dress',
    hat: { sort: 'bell', paint: colourOf('#5b3b3d') },
  },
  {
    skin: FAIR,
    hair: GREY,
    legs: colourOf('#33343a'),
    shoes: BLACK,
    wears: 'jacket',
    hat: { sort: 'soft', paint: colourOf('#7a7266') },
  },
  {
    skin: DARK,
    hair: BLACK,
    legs: colourOf('#4f463b'),
    shoes: LEATHER,
    wears: 'jacket',
    hat: { sort: 'cap', paint: colourOf('#4c453d') },
  },
  {
    skin: BROWN,
    hair: BLACK,
    legs: colourOf('#5d4030'),
    shoes: BLACK,
    wears: 'dress',
    hat: { sort: 'bell', paint: colourOf('#2d3442') },
  },
  {
    skin: PALE,
    hair: FAWN,
    legs: colourOf('#8b8371'),
    shoes: LEATHER,
    wears: 'jacket',
    hat: { sort: 'straw', paint: STRAW },
  },
  {
    skin: FAIR,
    hair: [0.2, 0.1, 0.05],
    hasLongHair: true,
    legs: colourOf('#a98069'),
    shoes: BLACK,
    wears: 'coat',
  },
];
