// How the outside of matter looks from close by. Each look is a pattern that a recipe can name for a surface, and is a
// function of its own in one of the files beside this one. `matter.ts` lists them, and says which one is asked.
//
// A pattern belongs to its piece: it is worked out from the place in the piece, so it holds still while the piece moves
// and turns. It goes on to ever finer sizes, and leaves out those that are finer than a pixel.

// A block has its two sides along x first, then the two along y. After them comes the one that faces out.
const FACE = 4u;

// The little bit of a surface that one pixel sees.
struct Speck {
  stuff: Stuff,
  // Where it lies in its piece, and which way it faces there. `sight` leads from it to the eye, and `eye` is 1 long.
  place: vec3f,
  facing: vec3f,
  sight: vec3f,
  eye: vec3f,
  // The way to the lamp.
  lamp: vec3f,
  // How wide one pixel is there, and how wide a grain or the whole piece is.
  pixel: f32,
  each: f32,
  // A seed of its copy, and three chances from -1 to 1 that follow from it.
  own: u32,
  same: vec3f,
  // The solid with flat sides that it lies on, if it does: which sides those are, its middle in the piece, and its radius.
  sides: vec2u,
  middle: vec3f,
  radius: f32,
  // Whether it lies on the surface that a block was cut from. That goes on past the sides of the block, and has no edges.
  goes_on: bool,
}

// What a speck looks like: the colour that it gives back in white light, how rough it is, which way it faces with all its
// small bumps, and how much light it gives of its own. `metal` is how much of it is bare metal, from 0 to 1. That lets no light
// in, and mirrors what is round it in its own colour.
struct Looked {
  wash: vec3f,
  rough: f32,
  facing: vec3f,
  glow: f32,
  metal: f32,
}

fn looked(speck: Speck) -> Looked {
  let stuff = speck.stuff;
  return look_of(speck, Looked(stuff.wash * (1 + 0.05 * speck.same.x), stuff.rough, speck.facing, stuff.glow, 0));
}

// How deep a place in a block lies under the side that it was cut from.
fn under_face(speck: Speck) -> f32 {
  let face = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + FACE]);
  return face.w - dot(speck.place - speck.middle, face.xyz);
}

// Smooth waves without order, from -1 to 1 along each axis. One wave is about as long as 1.
fn waves(place: vec3f) -> vec3f {
  let cell = floor(place);
  let within = place - cell;
  let blend = within * within * within * (within * (within * 6 - 15) + 10);
  let corner = vec3i(cell);
  var sum = vec3f(0);
  for (var nth = 0; nth < 8; nth += 1) {
    let step = vec3i(nth & 1, (nth >> 1) & 1, nth >> 2);
    let share = mix(1 - blend, blend, vec3f(step));
    sum += share.x * share.y * share.z * (2 * chances(corner_seed(corner + step)) - 1);
  }
  return sum;
}

fn corner_seed(corner: vec3i) -> u32 {
  let bits = vec3u(corner + 32768);
  return stirred(bits.x + (bits.y << 10) + (bits.y >> 22)) + stirred(bits.z * 7919 + 13);
}

// Waves on waves, each finer and lower than the last, down to the size of a pixel. The first is as long as `size`.
fn cloudy(place: vec3f, size: f32, pixel: f32, falls: f32) -> vec3f {
  var sum = vec3f(0);
  var long = size;
  var high = 1.0;
  for (var nth = 0; nth < 7; nth += 1) {
    let shows = smoothstep(1.5, 4.0, long / pixel);
    if (shows <= 0) { break; }
    sum += high * shows * waves(place / long + f32(nth) * 17.3);
    long /= 2.17;
    high *= falls;
  }
  return sum;
}

// Small balls side by side, anyhow, one to each cell of a frame of cells that are 1 wide. Tells the way from the middle of
// the nearest one, and how far off that is.
fn nearest_ball(place: vec3f) -> vec4f {
  let corner = floor(place - 0.5);
  var least = 9.0;
  var way = vec3f(0);
  for (var nth = 0; nth < 8; nth += 1) {
    let cell = vec3i(corner) + vec3i(nth & 1, (nth >> 1) & 1, nth >> 2);
    let bits = corner_seed(cell);
    let own = vec3f(vec3u(bits, bits >> 10, bits >> 20) & vec3u(1023)) / 1023;
    let between = place - (vec3f(cell) + 0.22 + 0.56 * own);
    let square = dot(between, between);
    if (square < least) {
      least = square;
      way = between;
    }
  }
  return vec4f(way, sqrt(least));
}

// How much a skin lights up toward its rim, where the eye looks along it.
fn rim_of(facing: vec3f, eye: vec3f) -> f32 {
  let aside = 1 - abs(dot(facing, eye));
  return aside * aside * (0.25 + 0.75 * aside);
}
