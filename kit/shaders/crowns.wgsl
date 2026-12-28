// Paints the pictures of the crowns of trees. It runs once, before the first picture. Every tree is then a copy of one of
// them, so ten thousand trees cost little more than their pixels.
//
// A crown is a rough ball of clumps, and each clump is many leaves. The eye sees it from the one angle that it has close
// to the ground. A crown looks alike from every side, so the same picture serves from further away too.
//
// `leaf_at` in `trees.wgsl` reads what is laid down here.

// So many clumps a crown has, and so many leaves each of them.
const CLUMPS = 112u;
const LEAVES = 240u;
// So many branches lead from the stem into the crown, and show where the leaves are thin.
const BRANCHES = 14u;

struct Painted {
  @builtin(position) at: vec4f,
  @location(0) @interpolate(flat) faces: vec2f,
  @location(1) @interpolate(flat) toward: f32,
  // How light it is beside the other leaves, and how much of the sky it sees.
  @location(2) @interpolate(flat) skin: vec2f,
}

// Which crown it is stands in how many leaves come before it. Of each crown, the branches come first.
@vertex
fn paint(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> Painted {
  let crown = which / (BRANCHES + CLUMPS * LEAVES);
  let own = which % (BRANCHES + CLUMPS * LEAVES);
  let form = form_of(crown);
  let side = vec2f(vec2u(corner, corner >> 1) & vec2u(1)) * 2 - 1;
  if own < BRANCHES { return branch(crown, own, form, side); }

  let clump = (own - BRANCHES) / LEAVES;
  let grown = clump_of(crown, clump, form);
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

  var painted: Painted;
  let seen = as_seen(place);
  let turned = last.x * 6.2831853;
  let long = vec2f(cos(turned), sin(turned));
  let leaf = side.x * LEAF.x * long + side.y * LEAF.y * vec2f(-long.y, long.x);
  painted.at = vec4f((seen.xy + leaf) / REACHES, 0.5 + 0.4 * seen.z / REACHES, 1);
  painted.faces = as_seen(normalize(faces)).xy;
  painted.toward = seen.z;
  let open = clamp((deep - 0.3) / 0.62, 0, 1) * clamp(0.62 + 0.38 * own_place.z, 0.2, 1);
  painted.skin = vec2f(mix(0.74, 1.22, grown.light) * mix(0.66, 1.34, last.y), open);
  return painted;
}

@fragment
fn lay(painted: Painted) -> Laid {
  let toward = painted.toward / REACHES * 0.5 + 0.5;
  return Laid(vec4f(painted.faces * 0.5 + 0.5, toward, 1), vec4f(painted.skin * vec2f(0.5, 1), 0, 1));
}

struct Laid {
  // Which way it faces to the right and up, as the eye sees it, how far it lies toward the eye, and that it is there.
  @location(0) leaves: vec4f,
  // How light it is, and how much of the sky it sees.
  @location(1) skins: vec4f,
}

// All lengths here are counted in half the width of a crown. The picture reaches so far to every side of its middle. The
// ground stage has the same number.
const REACHES = 1.15;
// Half as long and half as wide as a leaf is.
const LEAF = vec2f(0.021, 0.013);

struct Form {
  // How far the crown reaches along each axis: to the right, ahead and up.
  wide: vec3f,
  // Its outline has a few lobes: how many, and where the first of them is.
  lobes: vec2f,
  // Whether it runs to a point.
  is_pointed: bool,
}

// The last of the crowns run to a point, as firs do.
const ROUND_ONES = 10u;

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

// A branch: a thin strip from where the crown begins to the middle of one of its clumps.
fn branch(crown: u32, which: u32, form: Form, side: vec2f) -> Painted {
  let starts = as_seen(vec3f(0, 0, -0.95));
  let ends = as_seen(clump_of(crown, which, form).middle);
  let ahead = normalize(ends.xy - starts.xy + vec2f(0.0001, 0));
  let share = 0.5 + 0.5 * side.x;
  let wide = mix(0.03, 0.008, share);
  let place = mix(starts, ends, share);
  var painted: Painted;
  painted.at = vec4f((place.xy + side.y * wide * vec2f(-ahead.y, ahead.x)) / REACHES, 0.5 + 0.4 * place.z / REACHES, 1);
  painted.faces = vec2f(0.3 * side.y, 0);
  painted.toward = place.z;
  // So dark no leaf is, and `trees.wgsl` knows bark by it.
  painted.skin = vec2f(0, 0.35);
  return painted;
}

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

@group(0) @binding(0) var larger: texture_2d_array<f32>;
@group(0) @binding(1) var smaller: texture_storage_2d_array<rgba8unorm, write>;

// Half as large: each pixel is the middle of the four that it stands for. All four numbers of a pixel are counted times
// how much of it is covered, so what is empty has no say.
@compute @workgroup_size(8, 8)
fn halve(@builtin(global_invocation_id) pixel: vec3u) {
  if any(2 * pixel.xy >= textureDimensions(larger)) { return; }
  var sum = vec4f(0);
  for (var corner = 0u; corner < 4; corner += 1) {
    sum += textureLoad(larger, 2 * pixel.xy + (vec2u(corner, corner >> 1) & vec2u(1)), pixel.z, 0);
  }
  textureStore(smaller, pixel.xy, pixel.z, sum / 4);
}
