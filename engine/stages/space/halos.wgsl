// Draws the wide faint halo of each point. Where many points lie close together their halos add up, so a crowd of stars or
// of galaxies glows. It is worked at a quarter of the size of the picture, because nothing in it is sharp.

struct Star {
  at: vec2f,
  away: f32,
  light: u32,
  radius: f32,
  lean: u32,
  own: u32,
}

struct Lens {
  half: vec2f,
  core: f32,
  glare: f32,
}

@group(0) @binding(0) var<uniform> lens: Lens;
@group(0) @binding(1) var<storage, read> stars: array<Star>;

struct Drawn {
  @builtin(position) place: vec4f,
  @location(0) off: vec2f,
  @location(1) @interpolate(flat) light: vec3f,
}

const TOGETHER = 64;
// How far out a halo ends, in reaches of the core of a point.
const REACH = 34.0;
// The share of the light of a point that goes into its halo.
const SHARE = 0.3;

@vertex
fn corner(@builtin(vertex_index) corner: u32, @builtin(instance_index) group: u32) -> Drawn {
  let star = stars[group * TOGETHER + corner / 4];
  if (star.light == 0) { return Drawn(vec4f(9, 9, 0, 1), vec2f(), vec3f()); }
  let off = vec2f(f32(corner & 1), f32((corner >> 1) & 1)) * 2 - 1;
  // One that is very bright has a glare of its own already.
  let light = unpacked(star.light);
  let most = max(light.r, max(light.g, light.b));
  let shared_out = light * min(1, 2 / most) * SHARE * 2 / (REACH * REACH / 6);
  return Drawn(vec4f(star.at + REACH * off * lens.core / lens.half, 0, 1), off, shared_out);
}

@fragment
fn halo(star: Drawn) -> @location(0) vec4f {
  let left = max(0, 1 - dot(star.off, star.off));
  return vec4f(star.light * left * left, 0);
}

fn unpacked(bits: u32) -> vec3f {
  let parts = vec3f(f32(bits & 511), f32((bits >> 9) & 511), f32((bits >> 18) & 511));
  return parts * exp2(f32(i32(bits >> 27) - 15 - 9));
}
