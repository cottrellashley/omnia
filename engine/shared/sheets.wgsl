// The rings round a ball, as both shaders that draw them read them: one lays them over the picture, and the other lays
// their shadow on the ball. A ring is a flat sheet of rubble without any thickness of its own.

struct Sheet {
  // The middle of the ball, counted from the middle of the picture, and its radius.
  middle: vec3f,
  radius: f32,
  // Two ways in the plane of the rings, and the way up from it. Each is 1 long.
  right: vec3f,
  // How far out the outermost ring reaches, in radii of the ball. All that follows on the rings is counted in those.
  reach: f32,
  ahead: vec3f,
  strength: f32,
  up: vec3f,
  // Which thing of the plan the ball is, as the picture that the stages have filled names it. 0 is none in the picture.
  thing: u32,
  // The box round the ball in the picture: left, bottom, right and top. It is empty where no shadow is to be laid.
  box: vec4f,
  // Its rings and the lamps that shine on it: the first in the list, and how many.
  rings: vec2u,
  lamps: vec2u,
  // How flat the ball is, as kit/shaders/pressed.wgsl reads it.
  pressed: vec3f,
  // How strong their shadow falls on the ball.
  shade: f32,
}

struct Ring {
  // Its two edges.
  inner: f32,
  outer: f32,
  thick: f32,
  // 0 where it is even. Else it thins out from its inner edge to its outer one.
  core: f32,
  // What the rubble throws back, where it lies far apart and where it lies close together.
  thin: vec3f,
  rough: f32,
  close: vec3f,
  dust: f32,
  // Where in the endless row of ringlets this one begins.
  start: f32,
}

struct RingLamp {
  // The way to it from the middle of the ball.
  way: vec3f,
  radius: f32,
  // The light that it gives there, for red, green and blue.
  gives: vec3f,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> sheets: array<Sheet>;
@group(0) @binding(2) var<storage, read> rings: array<Ring>;
@group(0) @binding(3) var<storage, read> lamps: array<RingLamp>;

// How far something goes from one pixel to the next, for each length that a pixel is wide there. It grows this way with the
// place, and the place lies on ground that goes out along `up` and is looked at along `looks`.
fn stretch(grows: vec3f, up: vec3f, looks: vec3f) -> f32 {
  let square = dot(up, looks);
  let least = select(-0.03, 0.03, square >= 0) * length(looks);
  let deep = dot(grows, looks) / select(square, least, abs(square) < abs(least));
  return length((grows - up * deep).xy);
}

// How much of a stretch of the way outward lies in a ring, from 0 to 1. The stretch is `wide`, with its middle at `out`.
fn share_in(ring: Ring, out: f32, wide: f32) -> f32 {
  return saturate((min(out + wide / 2, ring.outer) - max(out - wide / 2, ring.inner)) / wide);
}

// How thick the rubble lies there. What is finer than the stretch is left out, so nothing flickers.
fn thick_at(ring: Ring, out: f32, wide: f32) -> f32 {
  var full = ring.thick;
  if ring.core > 0 {
    let far = clamp(out, ring.inner, ring.outer) / ring.outer;
    let fall = ring.core * ring.core;
    let near = (1 + fall) / (far * far + fall);
    full *= fall * (near * near - 1);
  }
  let uneven = ringlets(ring.start + out, wide);
  // The mean of all of it stays as thick as the ring is told.
  return full * exp(ring.rough * uneven.x - 0.5 * ring.rough * ring.rough * uneven.y);
}

// So many ringlets lie side by side in one radius of the ball, and in each finer row so many times more.
const RINGLETS = 21.0;
const FINER = 2.7;
const ROWS = 7u;
const WEAKER = 0.8;

// Ringlets upon ringlets: how much closer the rubble lies than on average, in a measure whose square has the second
// number for its mean.
fn ringlets(out: f32, wide: f32) -> vec2f {
  var sum = vec2f(0);
  var often = RINGLETS;
  var strength = 1.0;
  for (var row = 0u; row < ROWS; row += 1) {
    // A row comes in as a stretch gets smaller than its ringlets.
    let shows = strength * smoothstep(1.2, 0.4, wide * often);
    if shows <= 0 { break; }
    sum += vec2f(shows * waves(out * often, row), shows * shows * 0.25);
    often *= FINER;
    strength *= WEAKER;
  }
  return sum;
}

// A soft line through heights that are strewn from -1 to 1, one at each whole number.
fn waves(at: f32, row: u32) -> f32 {
  let whole = floor(at);
  let past = at - whole;
  let soft = past * past * (3 - 2 * past);
  return mix(strewn_at(u32(i32(whole)), row), strewn_at(u32(i32(whole) + 1), row), soft) * 2 - 1;
}

fn strewn_at(number: u32, row: u32) -> f32 {
  var mixed = number * 1664525u + (row + 1) * 1013904223u;
  mixed ^= mixed >> 15;
  mixed *= 2246822519u;
  mixed ^= mixed >> 13;
  mixed *= 3266489917u;
  mixed ^= mixed >> 16;
  return f32(mixed >> 8) / 16777216;
}
