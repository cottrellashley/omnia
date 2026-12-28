// What every shader of the look knows of the picture. This text stands in front of each of them.

struct Eye {
  // Which way is to the right, up the picture and toward the eye, each of length 1.
  right: vec3f,
  // How many pixels of the screen lie along one metre.
  a_metre: f32,
  up: vec3f,
  // Half of the depth that the picture holds, in metres.
  reach: f32,
  toward: vec3f,
  date: f32,
  // The place in the middle of the picture.
  middle: vec3f,
  // The beat that gentle loops move on, from 0 to 1.
  beat: f32,
  // Half the size of the screen, and of the inner picture, in pixels.
  half_screen: vec2f,
  half_inner: vec2f,
  // The way to the lamp, and how much of its light comes straight from it. The rest comes from every side.
  lamp: vec3f,
  sharp: f32,
  // The colour of the light, and how bright the sheet is: 1 is paper by day, and 0 is the dark sheet.
  tint: vec3f,
  day: f32,
  // How long a birth takes to be seen, and an end as well, in years.
  birth: f32,
  // How far the wall has opened onto its stone, in metres round its middle.
  opened: f32,
  // Widths of strokes are counted for a screen that is 1600 pixels high.
  pen: f32,
  // The radius of the ball that the strokes lie on, in metres. It is 0 where they lie on the ground.
  ball: f32,
  // The level of this picture. What begins at that level would just begin here.
  level: f32,
  // Tiles from some level on that came late: the level of the picture in which they stopped coming, and how far their
  // strokes have grown since they came.
  late_from: f32,
  late_held: f32,
  late_came: f32,
  // From a place to the picture that the lamp sees.
  to_lamp: mat4x4f,
}

@group(0) @binding(0) var<uniform> eye: Eye;

// A place in the picture, in pixels of the screen from its middle, with how near it is to the eye in metres.
fn seen(place: vec3f) -> vec3f {
  let from_middle = place - eye.middle;
  return vec3f(
    dot(from_middle, eye.right) * eye.a_metre,
    dot(from_middle, eye.up) * eye.a_metre,
    dot(from_middle, eye.toward),
  );
}

fn clipped(at: vec3f) -> vec4f {
  return vec4f(at.xy / eye.half_screen, 0.5 - 0.5 * at.z / eye.reach, 1);
}

// How far what begins at a level has grown in this picture, from 0 to 1.
fn grown_at(level: f32) -> f32 {
  let now = clamp((eye.level - level) / 0.8, 0, 1);
  if (level < eye.late_from) { return now; }
  // What was there before the tiles stopped coming stays.
  return max(clamp((eye.late_held - level) / 0.8, 0, 1), min(now, eye.late_came));
}

// How bright the sheet is at a place, from 0 to 1. On a ball it is day on one side and night on the other.
fn sheet_here(place: vec3f) -> f32 {
  if (eye.ball == 0) { return dot(eye.tint, vec3f(0.3, 0.5, 0.2)); }
  return smoothstep(-0.12, 0.13, dot(normalize(place), eye.lamp));
}

// Nothing is drawn of what stands here.
const NOWHERE = vec4f(2, 2, 2, 1);

// How much of a thing stands at the date, from 0 to 1. It is built after its birth and taken down before its end, so it
// neither comes nor goes from one picture to the next. What is not there gives a number below 0.
fn risen(years: vec2f) -> f32 {
  if (eye.date < years.x || eye.date >= years.y) { return -1; }
  return clamp(min(eye.date - years.x, years.y - eye.date) / eye.birth, 0.02, 1);
}

// Walls rise from the ground. What lies above the height that they have reached is pressed down to it.
fn raised(place: vec3f, rise: vec2f, share: f32) -> vec3f {
  if (share >= 1) { return place; }
  return vec3f(place.xy, min(place.z, rise.x + rise.y * share));
}

// A number from 0 to 1 that looks like chance, and is the same on every chip.
fn chance(seed: u32) -> f32 {
  let state = seed * 747796405u + 2891336453u;
  let word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return f32((word >> 22u) ^ word) / 4294967296.0;
}

fn from_two(packed: vec2f) -> vec3f {
  let z = 1 - abs(packed.x) - abs(packed.y);
  let turned = (1 - abs(packed.yx)) * select(vec2f(-1), vec2f(1), packed >= vec2f(0));
  return normalize(vec3f(select(turned, packed, z >= 0), z));
}
