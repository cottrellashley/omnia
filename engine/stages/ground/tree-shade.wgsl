// The trees as the brightest lamp sees them, for the shadows that they throw. A crown has the same ragged outline there as
// one of its pictures.

@group(0) @binding(0) var<uniform> shade: Shade;
// The rest is bound as in trees.wgsl.
@group(0) @binding(1) var<storage, read> stays: array<Stay>;
@group(0) @binding(2) var<storage, read> rows: array<vec4u>;
@group(0) @binding(3) var<storage, read> pages: array<StaysPage>;
@group(0) @binding(4) var<storage, read> page_of_piece: array<u32>;
@group(0) @binding(5) var smoothly: sampler;
@group(0) @binding(6) var leaves: texture_2d_array<f32>;

// How many rows a piece of a shelf has room for.
override ROWS_A_PIECE: u32;

struct Cast {
  @builtin(position) at: vec4f,
  @location(0) on_crown: vec2f,
  @location(1) @interpolate(flat) which: u32,
}

@vertex
fn throw_shadow(@builtin(vertex_index) corner: u32, @builtin(instance_index) at: u32) -> Cast {
  let page = pages[page_of_piece[at / ROWS_A_PIECE]];
  let tree = tree_in(rows[at]);
  let stay = stays[page.first + tree.row];
  var thrown: Cast;
  if !is_drawn(stay, page) { return thrown; }
  let grown = grown_of(tree, stay, page);
  let half = grown.half * page.metre;
  let side = vec2f(vec2u(corner, corner >> 1) & vec2u(1)) * 2 - 1;
  // A little behind the middle of the crown, so that the side of it which faces the lamp is lit.
  let long = stretched(grown, dot(placed(stay, page).axes[2], shade.toward));
  let aside = (side.x * shade.right + side.y * long * shade.up) * REACHES - 0.25 * shade.toward;
  thrown.at = drawn_for_lamp(grown.middle + half * aside, shade);
  thrown.on_crown = side * 0.5 + 0.5;
  thrown.which = picture_of(tree);
  return thrown;
}

@fragment
fn keep(thrown: Cast) {
  if textureSample(leaves, smoothly, thrown.on_crown, thrown.which).a < 0.5 { discard; }
}
