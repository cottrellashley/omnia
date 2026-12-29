import { CROWDS } from '../looks/crowds.ts';
import {
  BARKS,
  type Colour,
  GROWTHS,
  type Growth,
  growthNamed,
  LIES,
  OUTLINES,
  outlinesOf,
  type Pair,
  PICTURES,
  PLANTS,
  type Plant,
  picturesOf,
} from '../looks/plants.ts';

/* The lists of `kit/looks/plants.ts` in the language of shaders. Both only write down numbers that stand there. */

const small = (number: number): string => (Number.isInteger(number) ? `${number}.0` : `${number}`);
const pair = ([one, other]: Pair): string => `vec2f(${small(one)}, ${small(other)})`;
const three = (all: readonly [number, number, number]): string => `vec3f(${all.map(small).join(', ')})`;
const named = (names: readonly string[], as: string): string => {
  return names
    .map((name, at) => `const ${as}_${name.toUpperCase().replaceAll(' ', '_')} = ${at}u;`)
    .join('\n');
};

function growth(own: Growth): string {
  const { first } = picturesOf(own.name as Parameters<typeof picturesOf>[0]);
  return `Growth(${[
    `${first}u`,
    `${LIES.indexOf(own.lies)}u`,
    `${OUTLINES.indexOf(own.outline)}u`,
    `${own.stalks}u`,
    `${own.leaves}u`,
    `${own.whorl}u`,
    `${own.rings}u`,
    `vec2u(${own.forks[0]}, ${own.forks[1]})`,
    small(own.tall),
    small(own.spread),
    small(own.bare),
    small(own.lifts),
    ...[own.starts, own.rises, own.long, own.sags, own.stalk, own.leaf, own.leans, own.tapers].map(pair),
  ].join(', ')})`;
}

/** The sorts of crowns, for whoever paints them and for whoever draws their leaves one by one. */
export const GROWTHS_FOR_CHIP = `
struct Growth {
  // The first of its pictures.
  first: u32,
  // How its leaves lie, and what each of them looks like.
  lies: u32,
  outline: u32,
  stalks: u32,
  leaves: u32,
  whorl: u32,
  rings: u32,
  forks: vec2u,
  tall: f32,
  spread: f32,
  bare: f32,
  lifts: f32,
  starts: vec2f,
  rises: vec2f,
  long: vec2f,
  sags: vec2f,
  stalk: vec2f,
  leaf: vec2f,
  leans: vec2f,
  tapers: vec2f,
}
${named(LIES, 'LIE')}
${named(OUTLINES, 'OUTLINE')}
const GROWTHS = array<Growth, ${GROWTHS.length}>(
  ${GROWTHS.map(growth).join(',\n  ')},
);
// Which of them each picture shows.
const GROWTH_IN = array<u32, ${PICTURES}>(${GROWTHS.flatMap(({ pictures }, at) => {
  return Array.from({ length: pictures }, () => `${at}u`);
}).join(', ')});

fn growth_in(picture: u32) -> Growth {
  return GROWTHS[GROWTH_IN[picture]];
}
`;

const AUTUMNS: readonly Plant['autumn'][] = ['all colours', 'yellow', 'straw'];

function plant(own: Plant): string {
  const { first, many } = picturesOf(own.growth);
  const { lies, tall } = growthNamed(own.growth);
  const [one, two = 0, three_ = 0] = outlinesOf(own).map((outline) => OUTLINES.indexOf(outline));
  const { crown, middle, stem, thick, foot, top, leans, isSolid } = own.stands;
  const colours: readonly Colour[] = [own.stem, own.stalk, own.green, own.young];
  return `Plant(${[
    `vec2u(${first}, ${many})`,
    `${LIES.indexOf(lies)}u`,
    `vec4u(${one}, ${two}, ${three_}, ${outlinesOf(own).length})`,
    `${BARKS.indexOf(own.bark)}u`,
    `${AUTUMNS.indexOf(own.autumn)}u`,
    small(own.sheds),
    three(crown),
    pair(middle),
    small(stem),
    small(thick),
    small(foot),
    small(top),
    small(tall),
    small(leans),
    isSolid ? '1.0' : '0.0',
    ...colours.map(three),
  ].join(', ')})`;
}

/** What each plant looks like, for whoever draws one by its place in the list of crowds. */
export const PLANTS_FOR_CHIP = `
struct Plant {
  // The first of its pictures, and how many there are.
  pictures: vec2u,
  // How its leaves lie.
  lies: u32,
  // The outlines that its leaves may have, and how many of them there are.
  outlines: vec4u,
  bark: u32,
  autumn: u32,
  sheds: f32,
  // How its crown lies: a share of its height, and at least and at most so many halves of its width. Then how far its middle
  // is under the top and over the ground.
  crown: vec3f,
  middle: vec2f,
  // How far over that middle the stem ends, how thick it is, and how much thicker at its foot and at its end.
  stem: f32,
  thick: f32,
  foot: f32,
  top: f32,
  // How high the crown is in its picture, whether it runs to a point, and whether no light comes through it.
  tall: f32,
  leans: f32,
  solid: f32,
  stem_colour: vec3f,
  stalk_colour: vec3f,
  green: vec3f,
  young: vec3f,
}
const IN_CLUMPS = ${LIES.indexOf('in clumps')}u;
const ON_A_CUSHION = ${LIES.indexOf('on a cushion')}u;
const AS_BLADES = ${LIES.indexOf('as blades')}u;
${named(BARKS, 'BARK')}
${named(AUTUMNS, 'AUTUMN')}
const PLANTS = array<Plant, ${PLANTS.length}>(
  ${PLANTS.map(plant).join(',\n  ')},
);
// Which of them each sort of a crowd is. What is no plant has the first one.
const PLANT_OF = array<u32, ${CROWDS.length}>(${CROWDS.map(({ name }) => {
  return `${Math.max(
    PLANTS.findIndex((plant) => plant.name === name),
    0,
  )}u`;
}).join(', ')});

fn plant_of(sort: u32) -> Plant {
  return PLANTS[PLANT_OF[min(sort, ${CROWDS.length - 1}u)]];
}
`;
