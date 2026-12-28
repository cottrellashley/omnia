// Trees. Each crown is a copy of one of the pictures that `crowns.wgsl` has painted, and holds how deep every leaf lies. So
// two crowns grow into each other, and a crown stands half behind a wall, as they do. The stem is a strip by itself.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> stays: array<Stay>;
// The rows of the crowds on a page stand in the slot of its faces, behind those and behind the cover.
@group(0) @binding(2) var<storage, read> rows: array<vec4u>;
@group(0) @binding(3) var<storage, read> pages: array<StaysPage>;
@group(0) @binding(4) var<storage, read> page_of_piece: array<u32>;
// The crowns: which way each leaf faces and how deep it lies, and then how light it is.
@group(0) @binding(5) var smoothly: sampler;
@group(0) @binding(6) var leaves: texture_2d_array<f32>;
@group(0) @binding(7) var skins: texture_2d_array<f32>;
// What covers the ground, as `cover.wgsl` in the kit reads it.
@group(0) @binding(8) var cover_lamps: texture_2d<f32>;
@group(0) @binding(9) var cover_between: sampler;
@group(0) @binding(10) var cover_colours: texture_2d<f32>;
// That names this one as well. Only the light of the lamps is asked for here, so nothing is bound to it.
@group(0) @binding(11) var cover_rest: texture_2d<f32>;

// How many rows a piece of a shelf has room for.
override ROWS_A_PIECE: u32;

struct Seen {
  @builtin(position) at: vec4f,
  @location(0) on_crown: vec2f,
  // Which of the pictures it is, and whether that is seen from behind. Then the thing that it stands on.
  @location(1) @interpolate(flat) which: vec3u,
  @location(2) @interpolate(flat) colour: vec3f,
  // How far toward the eye the middle of the crown lies, and half its width, in widths.
  @location(3) @interpolate(flat) deep: vec2f,
  // How much of the light of the lamps falls on the ground round its stem.
  @location(4) @interpolate(flat) lamps: f32,
}

@vertex
fn crown(@builtin(vertex_index) corner: u32, @builtin(instance_index) at: u32) -> Seen {
  let page = pages[page_of_piece[at / ROWS_A_PIECE]];
  let tree = tree_in(rows[at]);
  let stay = stays[page.first + tree.row];
  var seen: Seen;
  if !is_drawn(stay, page) { return seen; }
  let grown = grown_of(tree, stay, page);
  let half = grown.half * page.metre;
  // A crown that is smaller than a pixel is not there.
  if 2 * half < pixel_at(grown.middle.z, eye) { return seen; }
  let side = vec2f(vec2u(corner, corner >> 1) & vec2u(1)) * 2 - 1;
  let standing = placed(stay, page);
  let up = standing.axes[2];
  let long = stretched(grown, up.z);
  seen.at = in_picture(grown.middle + vec3f(side * vec2f(1, long) * half * REACHES, 0), eye);
  seen.on_crown = side;
  seen.which = vec3u(picture_of(tree), tree.chance & 1, page.ball);
  seen.colour = colour_of(tree);
  seen.deep = vec2f(grown.middle.z, half);
  if eye.lit > 0 { seen.lamps = lamplight_at(grown.foot - up * over_flat(grown.foot, page), eye); }
  return seen;
}

struct Drawn {
  @location(0) thing: u32,
  @location(1) rest: vec4u,
  @builtin(frag_depth) depth: f32,
}

@fragment
fn leaf(seen: Seen) -> Drawn {
  let mirrored = select(1.0, -1.0, seen.which.y == 1);
  let place = vec2f(mirrored * seen.on_crown.x, -seen.on_crown.y) * 0.5 + 0.5;
  let one = textureSample(leaves, smoothly, place, seen.which.x);
  let skin = textureSample(skins, smoothly, place, seen.which.x);
  let steep = length(vec2f(dpdx(one.a), dpdy(one.a)));
  let far = (one.a - 0.5) / max(steep, 0.0001);
  let edge = told_edge(vec4f(far, vec3f(1000)), true);
  if one.a < 0.5 { discard; }
  let told = one.xyz / one.a * 2 - 1;
  let aside = vec2f(mirrored * told.x, told.y);
  let faces = vec3f(aside, sqrt(max(1 - dot(aside, aside), 0.05)));
  let light = skin.x / one.a * 2;
  let colour = select(seen.colour * light, BARK, light < 0.25);
  // The lamps of a street hang lower than most crowns reach, so those are lit from below and from the side.
  let gives = in_lamplight(colour, seen.lamps * mix(0.12, 0.95, smoothstep(0.55, -0.75, seen.on_crown.y)));
  let surface = Surface(
    seen.which.z | ON_GROUND | ROUGH,
    vec2f(skin.y / one.a, edge),
    normalize(faces),
    colour,
    0,
    gives,
    1,
  );
  let filled = packed(surface);
  return Drawn(filled.thing, filled.rest, depth_of(seen.deep.x + told.z * REACHES * seen.deep.y, eye));
}

struct Stem {
  @builtin(position) at: vec4f,
  @location(0) @interpolate(flat) thing: u32,
  @location(1) @interpolate(linear) edges: vec4f,
}

// The stem: a strip that gets thinner from the ground up into the crown.
@vertex
fn stem(@builtin(vertex_index) corner: u32, @builtin(instance_index) at: u32) -> Stem {
  let page = pages[page_of_piece[at / ROWS_A_PIECE]];
  let tree = tree_in(rows[at]);
  let stay = stays[page.first + tree.row];
  var seen: Stem;
  if !is_drawn(stay, page) { return seen; }
  let grown = grown_of(tree, stay, page);
  let pixel = pixel_at(grown.foot.z, eye);
  let thick = 0.05 * grown.half * page.metre;
  if 2 * thick < 0.4 * pixel { return seen; }
  var corners: array<vec2f, 4>;
  let which = select(corner, 5 - corner, corner > 1);
  for (var next = 0u; next < 4; next += 1) {
    let is_right = next == 1 || next == 2;
    let is_high = next > 1;
    let half = max(thick * select(1.25, 0.8, is_high), 0.5 * pixel);
    let place = select(grown.foot, grown.middle, is_high) + vec3f(select(-half, half, is_right), 0, 0);
    let landed = in_picture(place, eye);
    corners[next] = in_pixels(landed, eye.pixels);
    if next == which { seen.at = landed; }
  }
  seen.edges = from_edges(corners, which);
  seen.thing = page.ball | ON_GROUND;
  return seen;
}

@fragment
fn bark(seen: Stem) -> Filled {
  let spot = vec2f(0.6, told_edge(seen.edges, false));
  return packed(Surface(seen.thing, spot, vec3f(0, -0.5, 0.8660254), BARK, 0, vec3f(0), 1));
}

const BARK = vec3f(0.085, 0.068, 0.052);
const LEAF = vec3f(0.072, 0.102, 0.034);

// One tree is lighter than another, and one is a little warmer.
fn colour_of(tree: Tree) -> vec3f {
  let warm = 0.22 * (share_of(tree.chance, 2) - 0.5);
  return LEAF * mix(0.8, 1.25, share_of(tree.chance, 1)) * vec3f(1 + warm, 1, 1 - 0.6 * warm);
}
