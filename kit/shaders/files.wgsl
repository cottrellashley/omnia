// Whoever stands or goes along a line and is in the picture: boats, cars, lamps and people. `who.wgsl` in the engine finds
// them anew for each picture. A shader that draws them binds what that has found by the name `goers`, the shapes by the
// name `models`, and `moment`.

struct Moment {
  // How much of the day is gone at the date, in steps of 1/4294967296 of it.
  day: u32,
  // How close the eye is to each sort, two bits for each: 0 is close by, 1 in a street, and 2 from afar. Each number tells
  // of 16 sorts.
  far: vec4u,
  // Where those of each sort begin in the list of all that are found. Each row tells of four sorts.
  begins: array<vec4u, MOST_SORTS / 4>,
}

const MOST_SORTS = 64u;

// One shelf of the rows of all pages.
struct Shelf {
  // Where its blocks begin in the list of those of the picture, and how many there are.
  first: u32,
  blocks: u32,
  // How many rows all shelves before it have room for.
  rows_before: u32,
}

// One who is there.
struct Goer {
  // Where it touches the ground, in widths from the middle of the picture. Then how far it has come on its line, in metres.
  foot: vec3f,
  behind: f32,
  // Its own axes: to its right, ahead and up. Each is as long as a metre of it is in the picture.
  right: vec3f,
  chance: u32,
  ahead: vec3f,
  // Half of the row of its block, which is an even one, counted over all shelves. In the ten highest bits is the ball that it
  // stands on, by its number in the plan.
  block_and_ball: u32,
  up: vec3f,
  // How fast it goes, in metres a second. Whoever stands has 0.
  speed: f32,
  // The place right under it on level ground, as the cover is drawn: as if all ground lay as high as the middle of the
  // picture. Then how far it has come out, from 0 to 1.
  on_level: vec3f,
  much: f32,
}

// One draw takes all of a sort. The sort stands in the higher half of the number of each corner, because every chip gives
// that number as it is told to begin.
fn sort_of_corner(at: u32) -> u32 {
  return at >> 16;
}

fn goer_of(sort: u32, which: u32) -> Goer {
  return goers[begins_of(sort) + which];
}

fn begins_of(sort: u32) -> u32 {
  return moment.begins[sort / 4][sort % 4];
}

fn block_of(goer: Goer) -> u32 {
  return 2 * (goer.block_and_ball & 0x3fffff);
}

fn ball_of(goer: Goer) -> u32 {
  return goer.block_and_ball >> 22;
}

// Where something of theirs is, in widths from the middle of the picture. It is told by their own axes, in metres.
fn part_of(goer: Goer, at: vec3f) -> vec3f {
  return goer.foot + at.x * goer.right + at.y * goer.ahead + at.z * goer.up;
}

// So many rows of the models tell of each sort. The first has its measures, and the second the light that it throws.
const ROWS_A_SORT = 66u;

// How wide, long and high one of a sort is, in metres, and how strongly it stirs up the water.
fn size_of_sort(sort: u32) -> vec4f {
  return bitcast<vec4f>(models[sort * ROWS_A_SORT]).yxzw;
}

// The light that one of a sort throws on the ground: where the lamp is, to the right of its owner's middle, ahead of that and
// over the ground, and how far ahead its beam reaches, in metres. A lamp without a beam shines straight down. Where the lamp
// has no height there is none.
fn light_of_sort(sort: u32) -> vec4f {
  return bitcast<vec4f>(models[sort * ROWS_A_SORT + 1]);
}

// What one of them is, by chance: the row of the first face of its shape, how many faces that has, and its own paint. The
// last number is how many times as high as its shape it is.
struct Kind {
  first: u32,
  many: u32,
  paint: vec3f,
  high: f32,
}

fn kind_of(goer: Goer, sort: u32) -> Kind {
  let row = models[sort * ROWS_A_SORT + 2 + (goer.chance & 63)];
  let shape = row[(moment.far[sort / 16] >> (2 * (sort % 16))) & 3];
  let paint = colour_in(row.w) * mix(0.85, 1.12, share_of(goer.chance, 1));
  return Kind(shape & 0xfffff, shape >> 20, paint, 1 + f32(row.w >> 24) / 256);
}

// The colour in the three lower bytes of a number, which hold the roots of its parts.
fn colour_in(told: u32) -> vec3f {
  let root = vec3f(vec3u(told, told >> 8, told >> 16) & vec3u(0xff)) / 255;
  return root * root;
}

// Two triangles cover a face. This says which of its four corners each of their six corners is.
fn corner_of_face(at: u32) -> u32 {
  let next = at % 6;
  return select(next - 2, next % 3, next < 4);
}

// So many rows tell of a face.
const ROWS_A_FACE = 3u;

// A corner of a face of a shape, in metres.
fn corner_in(face: u32, which: u32) -> vec3f {
  let first = 3 * which;
  return vec3f(vec3i(number_in(face, first), number_in(face, first + 1), number_in(face, first + 2))) / 256;
}

// Which way the shape looks there: to its right, ahead and up. Its length is about 1.
fn way_in(face: u32, which: u32) -> vec3f {
  let first = 3 * which;
  return vec3f(vec3i(byte_in(face + 2, first), byte_in(face + 2, first + 1), byte_in(face + 2, first + 2))) / 127;
}

// Whether it gets no ink where it meets other faces.
fn is_plain(face: u32) -> bool {
  return (models[face + 1].w & 8) != 0;
}

fn byte_in(row: u32, at: u32) -> i32 {
  return i32(models[row][at / 4] << (24 - 8 * (at & 3))) >> 24;
}

fn number_in(face: u32, at: u32) -> i32 {
  let word = models[face + at / 8][(at / 2) & 3];
  return i32(word << (16 * (1 - (at & 1)))) >> 16;
}

// How a limb swings: how far its owner goes in one round of it, how high its joint is and how high it bends, all in metres,
// and how far it swings for each metre under the joint. Legs come first, then arms, and then the legs of whoever has four.
const SWINGS = array(
  vec4f(1.4, 0.84, 0.46, 0.4),
  vec4f(1.4, 1.36, 1.08, 0.34),
  vec4f(2.0, 1.02, 0.52, 0.42),
);

// Where a corner of a face lies on its owner at this moment, in metres. The legs and the arms of whoever walks swing. The
// knee of a leg that comes forward is bent, and so is the elbow before the body.
fn corner_of_goer(goer: Goer, kind: Kind, face: u32, which: u32) -> vec3f {
  var at = corner_in(face, which);
  let limb = models[face + 1].w & 7;
  if limb > 0 && goer.speed > 0 {
    let which_sort = (limb - 1) / 2;
    let swing = SWINGS[which_sort];
    let is_arm = which_sort == 1;
    // Of two alike the one is half a round behind the other, and an arm goes with the leg of the other side.
    let turn = goer.behind / swing.x * 6.2831853 + select(0.0, 3.1415927, ((limb & 1) == 0) != is_arm);
    let from_joint = max(swing.y - at.z, 0);
    let bent = select(-0.9 * max(cos(turn), 0), 0.35 + 0.3 * sin(turn), is_arm);
    let from_bend = max(swing.z - at.z, 0);
    at.y += sin(turn) * swing.w * from_joint + sin(bent) * from_bend;
    at.z += (1 - cos(bent)) * from_bend;
  }
  return at * vec3f(1, 1, kind.high);
}
