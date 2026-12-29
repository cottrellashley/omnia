// Finds the trees that are so close that their leaves are drawn one by one. Each comes into a list, with all that whoever
// draws it needs to know. A visitor sees few trees that close, so every leaf can have its own shape.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> stays: array<Stay>;
// The rows of the crowds on a page stand behind its faces and behind its cover. This looks through one shelf of them at a
// time.
@group(0) @binding(2) var<storage, read> rows: array<vec4u>;
@group(0) @binding(3) var<storage, read> pages: array<StaysPage>;
@group(0) @binding(4) var<storage, read> page_of_piece: array<u32>;
// Trees that stand side by side in the rows, up to 64 of them: the first one, and how many.
@group(0) @binding(5) var<storage, read> blocks: array<vec2u>;
@group(0) @binding(6) var<storage, read_write> close_ones: array<CloseTree>;
// What the chip is to draw of their leaves, and of their branches. How many trees there are is found here.
@group(0) @binding(7) var<storage, read_write> draws: array<Draw, 2>;
// What covers the ground, as `cover.wgsl` in the kit reads it.
@group(0) @binding(8) var cover_lamps: texture_2d<f32>;
@group(0) @binding(9) var cover_between: sampler;
@group(0) @binding(10) var cover_colours: texture_2d<f32>;
// That names this one as well. Only the light of the lamps is asked for here, so nothing is bound to it.
@group(0) @binding(11) var cover_rest: texture_2d<f32>;

struct Draw {
  corners: u32,
  many: atomic<u32>,
  first_corner: u32,
  first: u32,
}

// How many rows a piece of a shelf has room for.
override ROWS_A_PIECE: u32;

@compute @workgroup_size(64)
fn find(@builtin(workgroup_id) block: vec3u, @builtin(local_invocation_index) own: u32) {
  let trees = blocks[block.x];
  if own >= trees.y { return; }
  let at = trees.x + own;
  let page = pages[page_of_piece[at / ROWS_A_PIECE]];
  let tree = tree_in(rows[at]);
  let stay = stays[page.first + tree.row];
  if !is_drawn(stay, page) { return; }
  let plant = plant_of(tree.sort);
  let grown = grown_of(tree, plant, stay, page);
  let half = grown.half * page.metre;
  let out = in_leaves(2 * half / pixel_at(grown.middle.z, eye), plant);
  if out <= 0 { return; }
  let up = placed(stay, page).axes[2];
  let long = stretched(grown, up.z);
  let lands = in_picture(grown.middle, eye);
  if any(abs(lands.xy) > lands.w + 1.1 * REACHES * half * vec2f(1, long) / eye.reach) { return; }
  let found = atomicAdd(&draws[0].many, 1);
  atomicAdd(&draws[1].many, 1);
  if found >= arrayLength(&close_ones) { return; }
  let year = in_year(tree, plant, stay, page);
  var lamps = 0.0;
  if eye.lit > 0 { lamps = lamplight_at(grown.foot - up * over_flat(grown.foot, page), eye); }
  close_ones[found] = CloseTree(
    grown.middle,
    half,
    year.colour,
    long,
    picture_of(tree, plant) | ((tree.chance & 1) << 8) | (PLANT_OF[tree.sort] << 9),
    page.ball,
    tree.chance,
    out,
    lamps,
    year.gone,
  );
}
