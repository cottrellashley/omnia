// Where the edges of flat faces run in the picture. Whoever draws a face knows that exactly for each of its pixels, and
// tells it with the pixel. So the ink draws even lines as wide as a pen, and the last step of the picture makes the edges
// smooth. Neither needs a picture with more pixels than the screen has.

struct Edge {
  // How far the nearest edge of the face lies from the middle of the pixel, in pixels. NO_EDGE stands for none near by.
  far: f32,
  // The way there from the pixel: to the right, and down. Its length is 1.
  way: vec2f,
}

// An edge is told as far as this. A pen is never wider.
const NO_EDGE = 255.0 / 32;

// How far a corner of a face lies from each of its four edges, in pixels. Between the corners it runs evenly over the
// picture. `corners` are the places in the picture that its four corners land on, leftward round it, as `in_pixels` has
// them, and `which` is the corner itself. Two corners in one place have no edge between them.
fn from_edges(corners: array<vec2f, 4>, which: u32) -> vec4f {
  var all = corners;
  var far = vec4f(1000);
  for (var next = 0u; next < 4; next += 1) {
    let begins = all[next];
    let along = all[(next + 1) % 4] - begins;
    let long = length(along);
    let to_corner = all[which] - begins;
    if long > 0.01 { far[next] = (along.x * to_corner.y - along.y * to_corner.x) / long; }
  }
  return far;
}

// Where something lands in the picture, in pixels to the right and up from its middle.
fn in_pixels(at: vec4f, pixels: vec2f) -> vec2f {
  return at.xy / at.w * pixels / 2;
}

// The nearest edge, as one number from 0 to 1 that 16 bits hold: 8 for the way, and 8 for how far it is.
fn told_edge(far: vec4f) -> f32 {
  let right = dpdx(far);
  let down = dpdy(far);
  var nearest = 0u;
  for (var next = 1u; next < 4; next += 1) {
    if far[next] < far[nearest] { nearest = next; }
  }
  // Away from the edge it gets further off, so the way to it goes against that.
  let turn = fract(atan2(-down[nearest], -right[nearest]) / 6.2831853 + 1);
  let steps = round(vec2f(turn * 256, clamp(far[nearest], 0, NO_EDGE) * 32));
  return ((steps.x % 256) * 256 + steps.y) / 65535;
}

fn edge_in(told: f32) -> Edge {
  let steps = u32(round(told * 65535));
  let turn = f32(steps >> 8) / 256 * 6.2831853;
  return Edge(f32(steps & 0xff) / 32, vec2f(cos(turn), sin(turn)));
}
