// Where the leaves and the branches of a crown are, by rule. `crowns.wgsl` paints them all into one picture, for the trees
// that are seen from further off. Close by the ground stage draws the very same leaves one by one, so nothing moves on the
// way in.
//
// All lengths here are counted in half the width of a crown, from its middle: to the right, ahead and up.

// So many clumps a crown has, and so many leaves each of them.
const CLUMPS = 112u;
const LEAVES = 240u;
// So many branches lead from the stem into the crown, and show where the leaves are thin.
const BRANCHES = 14u;
// Half as long and half as wide as a leaf is.
const LEAF = vec2f(0.021, 0.013);
// The last of the crowns run to a point, as firs do.
const ROUND_ONES = 10u;

struct Form {
  // How far the crown reaches along each axis: to the right, ahead and up.
  wide: vec3f,
  // Its outline has a few lobes: how many, and where the first of them is.
  lobes: vec2f,
  // Whether it runs to a point.
  is_pointed: bool,
}

fn form_of(crown: u32) -> Form {
  let dice = strewn(vec3u(crown, 1, 1));
  let more = strewn(vec3u(crown, 1, 2));
  let is_pointed = crown >= ROUND_ONES;
  let wide = mix(vec2f(0.82), vec2f(1.14), dice.xy);
  return Form(vec3f(wide, select(0.92, 1.0, is_pointed)), vec2f(2 + floor(3 * more.x), 6.2831853 * more.y), is_pointed);
}

struct Clump {
  middle: vec3f,
  size: f32,
  light: f32,
}

fn clump_of(crown: u32, clump: u32, form: Form) -> Clump {
  let dice = strewn(vec3u(crown, clump, 21));
  let more = strewn(vec3u(crown, clump, 22));
  var way = around(dice.xy);
  if form.is_pointed {
    // From the top down it gets wider.
    let down = sqrt(dice.z);
    let turn = 6.2831853 * more.x;
    let far = 0.62 * down * mix(0.55, 1.0, more.y);
    return Clump(vec3f(far * cos(turn), far * sin(turn), 1.0 - 1.75 * down), mix(0.07, 0.17, down), more.z);
  }
  // There is little under a crown, and much on top.
  way.z = abs(way.z) * 1.15 - 0.45;
  let lobe = 1 + 0.2 * sin(form.lobes.x * atan2(way.y, way.x) + form.lobes.y);
  let far = mix(0.4, 0.86, dice.z) * lobe;
  return Clump(way * far * form.wide, mix(0.11, 0.25, more.x) * (1.15 - 0.35 * far), more.y);
}

struct Leaf {
  place: vec3f,
  // Which way it looks. Its length is not 1.
  faces: vec3f,
  // Which way it is long, as an angle in the picture.
  turned: f32,
  // How light it is beside the other leaves, and how much of the sky it sees.
  light: f32,
  open: f32,
}

// One of the leaves of a crown. The first LEAVES of them are in the first clump, and so on.
fn leaf_of(crown: u32, which: u32, form: Form) -> Leaf {
  let grown = clump_of(crown, which / LEAVES, form);
  let own = which + BRANCHES;
  let dice = strewn(vec3u(crown, own, 11));
  let more = strewn(vec3u(crown, own, 12));
  let last = strewn(vec3u(crown, own, 13));
  let out_of_clump = around(dice.xy);
  // Most leaves of a clump lie on its outer side.
  let own_place = out_of_clump * sqrt(mix(0.25, 1.12, dice.z));
  let place = grown.middle + own_place * grown.size * vec3f(1.15, 1.15, 0.75);
  let from_middle = place / form.wide;
  let deep = length(from_middle);
  // A leaf looks out of its clump and out of the crown, a little up, and each a little its own way.
  let faces = 0.42 * out_of_clump + 0.38 * place / max(length(place), 0.001) + 0.4 * (2 * more - 1) + vec3f(0, 0, 0.12);
  let open = clamp((deep - 0.3) / 0.62, 0, 1) * clamp(0.62 + 0.38 * own_place.z, 0.2, 1);
  return Leaf(place, faces, last.x * 6.2831853, mix(0.74, 1.22, grown.light) * mix(0.66, 1.34, last.y), open);
}

// Where every branch leaves the stem. Each leads to the middle of one of the clumps.
const FORK = vec3f(0, 0, -0.95);

// From right, ahead and up to right, up in the picture, and toward the eye, which looks down at 45 degrees.
fn as_seen(way: vec3f) -> vec3f {
  return vec3f(way.x, 0.70710678 * (way.y + way.z), 0.70710678 * (way.z - way.y));
}

// A way in space by chance, no way more often than another.
fn around(dice: vec2f) -> vec3f {
  let up = 2 * dice.x - 1;
  let turn = 6.2831853 * dice.y;
  let flat = sqrt(1 - up * up);
  return vec3f(flat * cos(turn), flat * sin(turn), up);
}

// Three shares from 0 to 1 for each point of a grid, which have nothing to do with those of its neighbours.
fn strewn(cell: vec3u) -> vec3f {
  var mixed = cell * 1664525u + 1013904223u;
  mixed.x += mixed.y * mixed.z;
  mixed.y += mixed.z * mixed.x;
  mixed.z += mixed.x * mixed.y;
  mixed ^= mixed >> vec3u(16);
  mixed.x += mixed.y * mixed.z;
  mixed.y += mixed.z * mixed.x;
  mixed.z += mixed.x * mixed.y;
  return vec3f(mixed >> vec3u(8)) / 16777216;
}
