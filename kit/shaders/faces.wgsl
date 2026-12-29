// The faces of buildings and bridges, as kit/templates/building/chip.ts lays them out, and what the faces of one of them
// share, as page.ts beside it does. A shader that draws them binds both lists by the names `faces` and `solids`.

struct Face {
  // Four corners, each with three whole numbers of 16 bits: to the east, to the north and up from the place of the
  // building, in steps of 1/32 m.
  corners: array<u32, 6>,
  // The row of its building in the page, what sort of face it is, and how many bays the edge has that it stands on.
  belongs: u32,
  // Of a wall, how high what stands opposite rises, and how far off that is. Of a roof, how much sky it sees. Then come
  // where on its edge a wall begins and ends, or where a rim is painted on a flat roof and how high that is, or how high the
  // walls end under something that stands on a roof.
  sky: u32,
}

struct Solid {
  // How high a floor is, how deep a row of houses is on it, its chance, the shape of its roof, and how many roofs on it slope.
  floors: u32,
  // Where its walls end, and where they begin.
  height: u32,
  // The way of the longest edge of its plan, to the east and to the north.
  along: u32,
  // How large its plan is, and how high the roof rises over the walls. Where that is level, how the rows of houses lie.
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
const BEAM = 7u;
const ROD = 8u;

const FOOT = 1.0 / 32;

// A corner of a face, in metres. They go leftward round the face as somebody sees it who stands outside.
fn corner_of(face: u32, which: u32) -> vec3f {
  return vec3f(vec3i(part_of(face, 3 * which), part_of(face, 3 * which + 1), part_of(face, 3 * which + 2))) * FOOT;
}

// The same corner in a picture where what stands on roofs has come out only so far, from 0 to 1. It grows up out of its roof.
fn corner_come_out(face: u32, which: u32, out: f32) -> vec3f {
  let corner = corner_of(face, which);
  if !is_on_roof(face) { return corner; }
  let roof = f32(faces[face].sky >> 16) * FOOT;
  return vec3f(corner.xy, min(corner.z, roof) + max(corner.z - roof, 0) * out);
}

fn is_on_roof(face: u32) -> bool {
  let sort = sort_of(face);
  return sort == UNIT || sort == TANK;
}

// Only a house with dates of its own has the top bit set. A bridge, a block, an earlier pack and a survey do
// not. This is the same rule as builtBy in engine/brain/meets.ts. Time is in seconds, measured from the start.
fn built_by(own: u32, age: f32, lasts: f32) -> f32 {
  if (own & 0x80000000u) == 0 { return 1; }
  let takes = min(21600000.0, lasts * 0.25);
  return saturate(min(age, lasts - age) / takes);
}

// A corner of a building that has come so far out of the ground, as `come_out` tells it. Its foot is in the ground all along.
// So where that falls away under the building, no light comes in under its walls.
fn grown_from_ground(corner: vec3f, out: f32) -> vec3f {
  return vec3f(corner.xy, corner.z * select(out, 1, corner.z < 0));
}

fn part_of(face: u32, at: u32) -> i32 {
  let word = faces[face].corners[at / 2];
  return select(i32(word << 16) >> 16, i32(word) >> 16, at % 2 == 1);
}

// Something long and thin, such as a cable of a bridge. Corners 0 and 1 of its face are its ends.
struct Rod {
  // Half of how thick it is, in metres.
  half: f32,
  // It comes out as something does that is so many metres large.
  counts: f32,
  // How it is painted, by its place in PAINTS.
  paint: u32,
}

fn rod_of(face: u32) -> Rod {
  return Rod(f32(part_of(face, 6)) / 256, f32(part_of(face, 7)) * FOOT, u32(part_of(face, 8)));
}

fn row_of(face: u32) -> u32 {
  return faces[face].belongs & 0xffff;
}

fn sort_of(face: u32) -> u32 {
  return (faces[face].belongs >> 16) & 0xff;
}

// How many bays the whole edge has that a wall stands on. A deck of a bridge has one, and a roof none.
fn bays_of(face: u32) -> f32 {
  return f32(faces[face].belongs >> 24);
}

// Where on its edge a wall begins and ends, as shares of the edge.
fn edge_of(face: u32) -> vec2f {
  return vec2f(vec2u(faces[face].sky >> 16, faces[face].sky >> 24) & vec2u(0xff)) / 255;
}

// How deep a flat roof lies inside the rim that is painted on it, in metres, or 0.
fn rim_on(face: u32) -> f32 {
  return f32(faces[face].sky >> 24) * FOOT;
}

// Whether that rim stands along a side of the face. A side is called by the corner that it begins at.
fn has_rim(face: u32, side: u32) -> bool {
  return ((faces[face].sky >> (16 + side)) & 1) == 1;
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

fn is_level(solid: Solid) -> bool {
  return ((solid.floors >> 24) & 0xf) == 0;
}

// The gabled and hipped shapes in ROOFS have a ridge. Other shapes do not share this detail.
fn has_ridge(solid: Solid) -> bool {
  let shape = (solid.floors >> 24) & 0xf;
  return shape == 1 || shape == 2;
}

fn ridge_of(solid: Solid) -> f32 {
  return walls_end(solid) + f32(solid.plan >> 16) * FOOT;
}

fn walls_end(solid: Solid) -> f32 {
  return f32(solid.height & 0xffff) * FOOT;
}

fn walls_begin(solid: Solid) -> f32 {
  return f32(solid.height >> 16) * FOOT;
}

// The way of the longest edge of its plan, to the east and to the north. Its length is 1.
fn way_along(solid: Solid) -> vec2f {
  return normalize(vec2f(vec2i(i32(solid.along << 16) >> 16, i32(solid.along) >> 16)));
}

// How large its plan is, in square metres.
fn area_of(solid: Solid) -> f32 {
  return f32(solid.plan & 0xffff);
}

// Of a bridge, how wide its deck is, in metres.
fn width_of_deck(solid: Solid) -> f32 {
  return f32(solid.plan & 0xffff) * FOOT;
}

// The rows of houses that lie on a solid which stands for them, as `rows.ts` beside its page lays them: how deep each of
// them is, in metres, or 0 where there are none, where their middle lies across the way of the longest edge, and whether
// their number is odd.
fn row_deep(solid: Solid) -> f32 {
  return f32((solid.floors >> 8) & 0xff) / 2;
}

fn middle_of_rows(solid: Solid) -> f32 {
  return f32(i32(solid.plan) >> 17) * 2 * FOOT;
}

fn rows_are_odd(solid: Solid) -> bool {
  return ((solid.plan >> 16) & 1) == 1;
}

// How many of the roofs slope that a level solid stands for, from 0 to 1.
fn roofs_slope(solid: Solid) -> f32 {
  return f32(solid.floors >> 28) / 15;
}

// A number by chance, for all that is set down by rule on a building. It follows from the building alone, so it is the
// same in every page that holds it and at every date.
fn seed_of(solid: Solid) -> i32 {
  let chance = (solid.floors >> 16) & 0xff;
  let plan = select(solid.plan, solid.plan & 0xffff, is_level(solid));
  return i32((chance + solid.height * 1664525u + plan * 1013904223u) >> 8);
}

// The side of a building that a wall belongs to, as one of eight numbers. It says roughly which way the wall runs.
fn side_of(face: u32) -> i32 {
  let way = vec2i(part_of(face, 3) - part_of(face, 0), part_of(face, 4) - part_of(face, 1));
  let first = select(0, 1, way.x > 0) + select(0, 2, way.y > 0);
  return first + select(0, 4, abs(way.x) > abs(way.y));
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
  return Dress(colour_in((wall)), colour_in((own >> 8) & 0xffff), (own >> 24) & 0xf, (own >> 28) & 7);
}

fn colour_in(told: u32) -> vec3f {
  let shown = vec3f(vec3u(told >> 11, (told >> 5) & 63, told & 31)) / vec3f(31, 63, 31);
  return select(pow((shown + 0.055) / 1.055, vec3f(2.4)), shown / 12.92, shown <= vec3f(0.04045));
}
