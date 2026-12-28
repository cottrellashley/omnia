// What every shader of the cloud knows. This text stands in front of each of them. Nothing here is read from data:
// where each parcel of gas is at a time follows from its number alone.

struct Sky {
  // Which way is to the right, up the picture and toward the eye, each of length 1.
  right: vec3f,
  // How many pixels of the screen lie along one unit.
  a_unit: f32,
  up: vec3f,
  // Widths of strokes are counted for a screen that is 1600 pixels high.
  pen: f32,
  toward: vec3f,
  // The clock that everything turns by. It is slowed, so that an eye can follow it.
  turn: f32,
  half_screen: vec2f,
  // Where the Sun stands in the picture, in pixels from its middle.
  sun: vec2f,
  // How long a stroke is, told in the clock of the turning. How far the cloud has fallen in. How far the planets have
  // gathered what lies on their tracks. How much of the gas has been blown away.
  drawn_out: f32,
  fall: f32,
  gather: f32,
  clear: f32,
  // How far the light of the Sun reaches over the sheet, in units. How bright the Sun burns. The beat. How bright the
  // stars are.
  light: f32,
  burns: f32,
  beat: f32,
  stars: f32,
  // For each body: where it is in the picture, in pixels, how near, and its radius in pixels. The Sun comes first, then
  // the planets, and the Moon is the last.
  bodies: array<vec4f, 10>,
  // Where something has just happened, in pixels, how far round it nothing is marked, and how much of the mark is over.
  passed: vec4f,
}

@group(0) @binding(0) var<uniform> sky: Sky;
@group(0) @binding(1) var blots: texture_2d<f32>;
@group(0) @binding(2) var smooth_out: sampler;

const BODIES = 10u;
const TURN = 6.2831853;
const NOWHERE = vec4f(2, 2, 2, 1);

// The radius of the track of each planet. They are drawn closer together than they are.
const TRACKS = array<f32, 9>(0.0, 1.02, 1.27, 1.54, 1.84, 2.50, 3.20, 3.98, 4.74);

fn chance(seed: u32) -> f32 {
  let state = seed * 747796405u + 2891336453u;
  let word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return f32((word >> 22u) ^ word) / 4294967296.0;
}

// How fast a track is run round, in turns of the clock. Inner ones are faster.
fn speed_at(track: f32) -> f32 { return 0.42 * pow(track, -1.5); }

fn seen(place: vec3f) -> vec3f {
  return vec3f(vec2f(dot(place, sky.right), dot(place, sky.up)) * sky.a_unit + sky.sun, dot(place, sky.toward));
}

// How far the light of the Sun has turned the dark sheet to paper here, from 0 to 1. It is a dawn that spreads outward.
fn lit_at(pixel: vec2f) -> f32 {
  let from_sun = (pixel - sky.sun) / sky.a_unit;
  let round = atan2(from_sun.y, from_sun.x);
  let wander = 0.030 * sin(2 * round + 0.7) + 0.022 * sin(3 * round + 2.9) + 0.012 * sin(7 * round + 1.1);
  return clamp((sky.light - length(from_sun) * (1 + wander)) / 3.6, 0, 1);
}
