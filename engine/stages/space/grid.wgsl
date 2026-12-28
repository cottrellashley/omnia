// The grid of empty places that all webs lie in, as `contract/webs.ts` says, and the numbers it is thrown from, as
// `contract/seeds.ts` does.

// After so many cubes each way, the same empty places come again.
const AGAIN = 8;
const GRID_SEED = 1u;
const LARGER = 0.7;
const BENT = 0.22;

fn seed_in(seed: u32, part: u32) -> u32 {
  var bits = seed + (part + 1) * 0x9e3779b9u;
  bits = (bits ^ (bits >> 16)) * 0x21f0aaadu;
  bits = (bits ^ (bits >> 15)) * 0x735a2d97u;
  return bits ^ (bits >> 15);
}

fn thrown(seed: u32, at: u32) -> f32 {
  return f32(seed_in(seed, at) >> 8) / 16777216.0;
}

// How far off a place in space lies in the bent grid.
fn bend_at(place: vec3f) -> vec3f {
  let one = place.yzx;
  let other = place.zxy;
  return BENT * (sin(1.1 * one + 0.7 * other) + 0.6 * sin(2.3 * other - 1.7 * one));
}

// The empty place of one cube of the grid.
struct Empty {
  // The way to its middle, and the square of that, but less for a larger one.
  way: vec3f,
  square: f32,
  // How much of what was in it has come together round it.
  left: f32,
}

fn empty_in(cube: vec3i, place: vec3f) -> Empty {
  let held = vec3u(((cube % AGAIN) + AGAIN) % AGAIN);
  let own = seed_in(seed_in(seed_in(GRID_SEED, held.x), held.y), held.z);
  let way = vec3f(cube) - place + vec3f(thrown(own, 0), thrown(own, 1), thrown(own, 2));
  return Empty(way, dot(way, way) - LARGER * thrown(own, 3), thrown(own, 4));
}

// How much has come together in a place, by the mean of what the empty places round it have let go.
fn full_of(mean: f32) -> f32 {
  return saturate((mean - 0.2) / 0.6);
}
