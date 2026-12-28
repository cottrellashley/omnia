// Where the edges of flat faces run in the picture. Whoever draws a face knows that exactly for each of its pixels, and
// tells it with the pixel. So the ink draws even lines as wide as a pen, and says how an edge cuts a pixel. The last step
// of the picture makes the edges smooth by that. Neither needs a picture with more pixels than the screen has.

struct Edge {
  // How far the nearest edge of the face lies from the middle of the pixel, in pixels. NO_EDGE stands for none near by.
  far: f32,
  // The way there from the pixel: to the right, and down. Its length is 1.
  way: vec2f,
  // Whether the face is so narrow in the picture that a line along its edges would leave nothing of it.
  is_thin: bool,
}

// An edge is told as far as this. A pen is never wider.
const NO_EDGE = 127.0 / 32;
// A face of fewer pixels from one edge to the one across from it is thin.
const THIN = 3.0;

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

// One edge of a face, as one number from 0 to 1 that 16 bits hold: 8 for the way, 7 for how far it is, and one for whether
// the face is thin. It is the nearest edge, or the first of the four where only that one counts.
fn told_edge(far: vec4f, only_first: bool) -> f32 {
  let right = dpdx(far);
  let down = dpdy(far);
  var nearest = 0u;
  for (var next = 1u; next < 4 && !only_first; next += 1) {
    if far[next] < far[nearest] { nearest = next; }
  }
  let thin = select(0.0, 128.0, far[nearest] + far[(nearest + 2) % 4] < THIN);
  // Away from the edge it gets further off, so the way to it goes against that.
  let turn = fract(atan2(-down[nearest], -right[nearest]) / 6.2831853 + 1);
  let steps = round(vec2f(turn * 256, clamp(far[nearest], 0, NO_EDGE) * 32));
  return ((steps.x % 256) * 256 + steps.y + thin) / 65535;
}

// The same for what has no edge near by.
const NO_EDGE_TOLD = 127.0 / 65535;

fn edge_in(told: f32) -> Edge {
  let steps = u32(round(told * 65535));
  let turn = f32(steps >> 8) / 256 * 6.2831853;
  return Edge(f32(steps & 0x7f) / 32, vec2f(cos(turn), sin(turn)), (steps & 0x80) != 0);
}

// How an edge that runs through a pixel cuts it in two. It shows one of them. The other shows in one of
// the four pixels beside it, and has a share of this one, from 0 to 0.5.
struct Cut {
  // The way to that pixel: right, down, left or up.
  side: u32,
  much: f32,
}

const SIDES = array<vec2f, 4>(vec2f(1, 0), vec2f(0, 1), vec2f(-1, 0), vec2f(0, -1));

// How an edge of the face that a pixel shows cuts that pixel.
fn cut_by(edge: Edge) -> Cut {
  let lies = abs(edge.way.x) >= abs(edge.way.y);
  let along = select(edge.way.y, edge.way.x, lies);
  let side = select(select(3u, 1u, along > 0), select(2u, 0u, along > 0), lies);
  return Cut(side, max(0.5 - edge.far / abs(along), 0));
}

// How the edge of the face that is seen beside a pixel cuts the pixel. `side` is the way to that face.
fn cut_beside(edge: Edge, side: u32) -> Cut {
  let all = SIDES;
  let back = -dot(edge.way, all[side]);
  // An edge that runs more the other way is found from another side.
  if back < 0.7 { return Cut(side, 0); }
  return Cut(side, clamp(edge.far / back - 0.5, 0, 0.5));
}

// The same as one number, which the picture of light holds beside its three colours. 0 stands for a whole pixel.
fn told_cut(cut: Cut) -> f32 {
  return select(0, f32(cut.side) + cut.much, cut.much > 0);
}

// How far to look aside from the middle of a pixel, so that a picture read smoothly gives both sides their shares.
fn aside_in(told: f32) -> vec2f {
  let all = SIDES;
  let side = floor(told);
  return all[u32(side) & 3] * (told - side);
}
