// Lays the picture of the lamp over what the eye sees, and over nothing more. So its pixels are as fine as they can be.
//
// `shade.ts` lays it first over all that the picture may show, up to the top of the highest thing near by. The stages
// then fill the picture, and this reads from it how much of all that the eye truly sees. Without it a park beside a tower
// would get shadows as coarse as the tower is high.

// The pixels of the lamp keep their places on the ground while the view moves, so they lie on a grid there. On each axis
// one of four sizes is taken, or a half of it, or a quarter, and so on. All lengths are in widths.
struct Grids {
  // How large a pixel is, for each of the four, from the size in the first picture down.
  right: vec4f,
  // How far before the beginning of that picture the last line of such a grid lies.
  before_right: vec4f,
  up: vec4f,
  before_up: vec4f,
}

// From where to where the eye sees something, on the two axes of the first picture, in steps.
struct Seen {
  least: array<atomic<u32>, 2>,
  most: array<atomic<u32>, 2>,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var depths: texture_depth_2d;
@group(0) @binding(2) var<storage, read_write> shade: Shade;
@group(0) @binding(3) var<uniform> grids: Grids;
@group(0) @binding(4) var<storage, read_write> seen: Seen;

// The first picture has so many steps along a side.
const STEPS = 4194304.0;
// Every second pixel is looked at in each direction, and each call looks at so many by so many of them.
const APART = 2u;
const LOOKS = 8u;
// So many pixels of the lamp stay free along each side, for the pixels that were not looked at.
const FREE = 12.0;
// The pixels are never made smaller than by so many quarters of an octave.
const FINEST = 48;

@compute @workgroup_size(8, 8)
fn look(@builtin(global_invocation_id) call: vec3u) {
  var least = vec2f(1);
  var most = vec2f(0);
  for (var next = 0u; next < LOOKS * LOOKS; next += 1) {
    let pixel = APART * (call.xy * LOOKS + vec2u(next % LOOKS, next / LOOKS));
    if any(vec2f(pixel) >= eye.pixels) { continue; }
    let depth = textureLoad(depths, pixel, 0);
    if depth <= FURTHEST { continue; }
    let place = place_of(vec2f(pixel) + 0.5, eye);
    let point = vec3f(place, 0) - toward_at(depth, eye) * way_at(place, eye);
    let at = in_lamps_picture(point, shade).xy;
    // Another body in the sky lies outside of it.
    if any(at < vec2f(0)) || any(at > vec2f(1)) { continue; }
    least = min(least, at);
    most = max(most, at);
  }
  if any(most < least) { return; }
  atomicMin(&seen.least[0], u32(least.x * STEPS));
  atomicMin(&seen.least[1], u32(least.y * STEPS));
  atomicMax(&seen.most[0], u32(ceil(most.x * STEPS)));
  atomicMax(&seen.most[1], u32(ceil(most.y * STEPS)));
}

@compute @workgroup_size(1)
fn lay() {
  let least = vec2f(f32(atomicLoad(&seen.least[0])), f32(atomicLoad(&seen.least[1]))) / STEPS;
  let most = vec2f(f32(atomicLoad(&seen.most[0])), f32(atomicLoad(&seen.most[1]))) / STEPS;
  // Where the eye sees none of it, it stays as it is.
  if any(most <= least) { return; }
  let right = laid_over(least.x, most.x, shade.left, 1 / shade.per.x, grids.right, grids.before_right);
  let up = laid_over(least.y, most.y, shade.bottom, 1 / shade.per.y, grids.up, grids.before_up);
  shade.left = right.x;
  shade.bottom = up.x;
  shade.per = vec3f(1 / right.y, 1 / up.y, shade.per.z);
}

// Where the picture begins on one axis, and how long it is there. `least` and `most` are shares of the first picture,
// which `begins` there and is so `long`.
fn laid_over(least: f32, most: f32, begins: f32, long: f32, sizes: vec4f, before: vec4f) -> vec2f {
  let span = (most - least) * long;
  let enough = span / (shade.side - 2 * FREE - 1);
  let finer = clamp(i32(floor(4 * log2(sizes.x / enough) - 0.01)), 0, FINEST);
  if finer == 0 { return vec2f(begins, long); }
  let pixel = ldexp(sizes[finer % 4], -(finer / 4));
  let grid = before[finer % 4];
  let spare = shade.side - span / pixel;
  let first = floor((least * long + grid) / pixel - spare / 2);
  return vec2f(begins - grid + first * pixel, shade.side * pixel);
}
