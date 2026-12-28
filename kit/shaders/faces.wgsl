// The faces of buildings, as kit/templates/building/chip.ts lays them out, and what the faces of one building share, as
// page.ts beside it does. A shader that draws them binds both lists by the names `faces` and `solids`.

struct Face {
  // Four corners, each with three whole numbers of 16 bits: to the east, to the north and up from the place of the
  // building, in steps of 1/32 m.
  corners: array<u32, 6>,
  // The row of its building in the page, what sort of face it is, and how many bays the edge has that it stands on.
  belongs: u32,
  // Of a wall, how high what stands opposite rises, and how far off that is. Of a roof, how much sky it sees. Then come
  // where on its edge a wall begins and ends.
  sky: u32,
}

struct Solid {
  // How high a floor is, how wide a bay, its chance, and the shape of its roof.
  floors: u32,
  // Where its walls end, and where they begin.
  height: u32,
  // The way of the longest edge of its plan, to the east and to the north.
  along: u32,
  // How large its plan is, and how high the roof rises over the walls.
  plan: u32,
}

// What sort of face it is, by its place in SORTS_OF_FACE.
const WALL = 0u;
const BARE_WALL = 1u;
const DECK = 2u;
const RIM = 3u;
const SLOPE = 4u;
const UNIT = 5u;
const TANK = 6u;

const FOOT = 1.0 / 32;

// A corner of a face, in metres. They go leftward round the face as somebody sees it who stands outside.
fn corner_of(face: u32, which: u32) -> vec3f {
  return vec3f(vec3i(part_of(face, 3 * which), part_of(face, 3 * which + 1), part_of(face, 3 * which + 2))) * FOOT;
}

fn part_of(face: u32, at: u32) -> i32 {
  let word = faces[face].corners[at / 2];
  return select(i32(word << 16) >> 16, i32(word) >> 16, at % 2 == 1);
}

fn row_of(face: u32) -> u32 {
  return faces[face].belongs & 0xffff;
}

fn sort_of(face: u32) -> u32 {
  return (faces[face].belongs >> 16) & 0xff;
}

// How many bays the whole edge has that a wall stands on.
fn bays_of(face: u32) -> f32 {
  return f32(faces[face].belongs >> 24);
}

// Where on its edge a wall begins and ends, as shares of the edge.
fn edge_of(face: u32) -> vec2f {
  return vec2f(vec2u(faces[face].sky >> 16, faces[face].sky >> 24) & vec2u(0xff)) / 255;
}

// How much of the sky a spot of a face sees, from 0 to 1. A wall sees what the house opposite leaves of it, and more of it
// the higher the spot lies.
fn sky_over(face: u32, high: f32) -> f32 {
  let sky = faces[face].sky;
  let sort = sort_of(face);
  if sort != WALL && sort != BARE_WALL { return f32(sky & 0xff) / 255; }
  let told = vec2f(vec2u(sky, sky >> 8) & vec2u(0xff));
  let opposite = told * told / 128;
  let over = max(opposite.x - high, 0);
  if over == 0 { return 1; }
  return 1 - over / sqrt(over * over + opposite.y * opposite.y);
}

fn floor_of(solid: Solid) -> f32 {
  return f32(solid.floors & 0xff) * FOOT;
}

fn bay_of(solid: Solid) -> f32 {
  return f32((solid.floors >> 8) & 0xff) * FOOT;
}

fn walls_end(solid: Solid) -> f32 {
  return f32(solid.height & 0xffff) * FOOT;
}

// The colours that five bytes of a stay tell: of its walls and of its roof, as amounts of light. The last byte names the
// sort of its walls and that of its roof. `dress.ts` lays them out.
struct Dress {
  wall: vec3f,
  roof: vec3f,
  walls: u32,
  roofing: u32,
}

fn dress_of(high: u32, own: u32) -> Dress {
  let wall = (high >> 24) | ((own & 0xff) << 8);
  return Dress(colour_in((wall)), colour_in((own >> 8) & 0xffff), (own >> 24) & 0xf, own >> 28);
}

fn colour_in(told: u32) -> vec3f {
  let shown = vec3f(vec3u(told >> 11, (told >> 5) & 63, told & 31)) / vec3f(31, 63, 31);
  return select(pow((shown + 0.055) / 1.055, vec3f(2.4)), shown / 12.92, shown <= vec3f(0.04045));
}
