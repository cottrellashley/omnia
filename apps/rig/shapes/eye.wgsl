// What the eye sees of the plain ground. The view is parallel, and tipped over by half of a right angle.

struct Eye {
  // The place on the ground in the middle of the picture, in metres.
  middle: vec2f,
  // Half of the width and half of the height of the picture, in metres across the line of sight.
  reach: vec2f,
  // The way to the lamp: to the right, away from the eye, and up. Its length is 1.
  lamp: vec3f,
  // How far before and behind the middle the picture holds things, in metres.
  depth: f32,
}

// The sine of half of a right angle.
const TIPPED = 0.70710678;

// The place of a point in the picture. What is further from the eye is deeper.
fn in_picture(point: vec3f, eye: Eye) -> vec4f {
  let from_middle = vec3f(point.xy - eye.middle, point.z);
  let up = TIPPED * (from_middle.y + from_middle.z);
  let away = TIPPED * (from_middle.y - from_middle.z);
  return vec4f(from_middle.x / eye.reach.x, up / eye.reach.y, 0.5 + 0.5 * away / eye.depth, 1);
}

// The light on a face, as a share of all the light there is.
fn light_on(faces: vec3f, eye: Eye) -> f32 {
  return 0.25 + 0.75 * max(dot(faces, eye.lamp), 0);
}

struct Pixel {
  @location(0) colour: vec4f,
  // What is under the pixel, as a number.
  @location(1) identity: u32,
}
