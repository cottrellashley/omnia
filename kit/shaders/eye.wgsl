// How a picture sees. This is the one place that says where a point in space lands in the picture, and which way a
// pixel of the picture looks.
//
// Points are counted from the middle of the picture, in widths of it: to the right, up, and toward the eye.

struct Eye {
  // Half of the picture to the right, and up. Its short side is one width.
  reach: vec2f,
  // The picture in pixels.
  pixels: vec2f,
  // How deep the picture holds its own middle, and how fast that grows toward the eye.
  deep: vec2f,
  // How many widths more the picture takes in for each width that one goes further off. At 0 the view is parallel.
  perspective: f32,
  // How far the picture has gone from what a camera sees to ink and colour: 0 from space, and 1 close to the ground.
  drawn: f32,
  // How strong the lines are that a thing close by has on it.
  inked: f32,
  // How many of the windows and lamps in the middle of the picture are lit: 0 by day, and 1 by night.
  lit: f32,
  // How many of them a theme has lit by day as well.
  lit_by_day: f32,
  // Where the pictures of the cover of the ground lie, for `laid.wgsl`: how far over the middle of this one theirs is, and how
  // fine they are up and down against it.
  cover_up: f32,
  cover_fine: f32,
  // How many times as much light the eye lets in, where it has got used to a lamp that stands low.
  used: f32,
}

// Where a point lands. What is nearer to the eye is larger, and has the greater depth. The depth runs evenly over
// anything flat, so a triangle needs it at its corners alone. Whatever is very far away keeps a place in the picture.
fn in_picture(point: vec3f, eye: Eye) -> vec4f {
  let away = 1 - eye.perspective * point.z;
  return vec4f(point.xy / eye.reach, max(eye.deep.x + eye.deep.y * point.z, FURTHEST * away), away);
}

// The depth of a point that lies so far toward the eye from the middle, for a shader that finds it pixel by pixel.
fn depth_of(toward: f32, eye: Eye) -> f32 {
  return max((eye.deep.x + eye.deep.y * toward) / (1 - eye.perspective * toward), FURTHEST);
}

// The way back.
fn toward_at(depth: f32, eye: Eye) -> f32 {
  return (depth - eye.deep.x) / (eye.deep.y + eye.perspective * depth);
}

// The picture starts with a depth of 0 everywhere. What is drawn has more than that.
const FURTHEST = 1e-30;

// How many times as bright the lamps of a ground look as they are. An eye that is used to the dark sees faint lamps much
// better than their light would say, so a globe shows its villages. The closer it comes the less it is used to it, and in a
// street each lamp is as bright as it is. A picture from above and the streets themselves both go by this, so that a town
// has the same light on both sides of the change from one to the other. `radius`: that of the ground, in widths of the
// picture.
fn lamps_look(radius: f32) -> f32 {
  return clamp(pow(IN_A_STREET * radius, -0.277), 1, MOST_OF_LAMPS);
}
// How wide a picture is, against the radius of the ground, that shows each lamp as it is.
const IN_A_STREET = 1.6e-4;
const MOST_OF_LAMPS = 10.0;

// The place of a pixel, on the plane through the middle of the picture. Pixels are counted from the upper left.
fn place_of(pixel: vec2f, eye: Eye) -> vec2f {
  return (pixel / eye.pixels * 2 - 1) * vec2f(1, -1) * eye.reach;
}

// The way that the picture looks at a place of that plane. Each step of length 1 goes one width deeper.
fn way_at(place: vec2f, eye: Eye) -> vec3f {
  return vec3f(place * eye.perspective, -1);
}

// How wide a pixel is where something lies so far toward the eye from the middle.
fn pixel_at(toward: f32, eye: Eye) -> f32 {
  return 2 * eye.reach.y / eye.pixels.y * (1 - eye.perspective * toward);
}
