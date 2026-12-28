// A bank of gas over the plain ground, kept in bricks. A ray walks through it in steps of one length.

@group(0) @binding(0) var<uniform> eye: Eye;
// Which brick stands in each cell of the bank, counted from 1. In a cell with 0 there is no gas.
@group(0) @binding(1) var bricks_in_cells: texture_3d<u32>;
@group(0) @binding(2) var bricks: texture_3d<f32>;
@group(0) @binding(3) var between_pixels: sampler;

override STEPS: u32;
// The side of a brick in pixels. The outermost ones repeat those of its neighbours.
override BRICK: f32;
// How wide the bank is, and how high its top and its underside lie, in metres.
override WIDE: f32;
override TOP: f32;
override UNDERSIDE: f32;

struct Seen {
  @builtin(position) place: vec4f,
  // From the middle of the picture, in halves of its width and its height.
  @location(0) at: vec2f,
}

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> Seen {
  let at = vec2f(f32(corner & 1) * 4 - 1, f32(corner >> 1) * 4 - 1);
  return Seen(vec4f(at, 0, 1), at);
}

fn thickness(point: vec3f) -> vec2f {
  let cells = vec3f(textureDimensions(bricks_in_cells));
  let across = vec3f(point.xy / WIDE + 0.5, (point.z - UNDERSIDE) / (TOP - UNDERSIDE)) * cells;
  if any(across < vec3f(0)) || any(across >= cells) { return vec2f(0); }
  let brick = textureLoad(bricks_in_cells, vec3u(across), 0).r;
  if brick == 0 { return vec2f(0); }
  let pixels = vec3f(textureDimensions(bricks));
  let pile = vec3u(pixels / BRICK);
  let slot = brick - 1;
  let corner = vec3f(vec3u(slot % pile.x, (slot / pile.x) % pile.y, slot / (pile.x * pile.y))) * BRICK;
  let read = textureSampleLevel(bricks, between_pixels, (corner + 1 + fract(across) * (BRICK - 2)) / pixels, 0);
  // The bank thins out toward its edge.
  let out = length(point.xy) / (0.5 * WIDE);
  return vec2f(read.r * saturate(1.4 - 1.4 * out), read.g);
}

@fragment
fn walked(seen: Seen) -> @location(0) vec4f {
  let up = seen.at.y * eye.reach.y;
  // Where the line of sight meets the plane through the middle of the picture, and which way it goes from there.
  let start = vec3f(eye.middle + vec2f(seen.at.x * eye.reach.x, TIPPED * up), TIPPED * up);
  let away = vec3f(0, TIPPED, -TIPPED);
  let first = (start.z - TOP) / TIPPED;
  let step = (TOP - UNDERSIDE) / TIPPED / f32(STEPS);
  var light = vec3f(0);
  var let_through = 1.0;
  for (var taken = 0u; taken < STEPS; taken += 1) {
    let gas = thickness(start + away * (first + step * (f32(taken) + 0.5)));
    let hides = 1 - exp(-gas.x * step * 0.02);
    light += let_through * hides * mix(vec3f(0.55, 0.62, 0.75), vec3f(0.95, 0.72, 0.5), gas.y);
    let_through *= 1 - hides;
  }
  return vec4f(light, 1 - let_through);
}
