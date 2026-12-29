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
@group(0) @binding(7) var skins: texture_2d_array<f32>;

// How many rows a piece of a shelf has room for.
override ROWS_A_PIECE: u32;

struct Cast {
  @builtin(position) at: vec4f,
  @location(0) on_crown: vec2f,
  @location(1) @interpolate(flat) which: u32,
  // The same place in cells of flecks, how wide a cell is in pixels of the lamp, and a number of this tree.
  @location(2) in_cells: vec2f,
  @location(3) @interpolate(flat) own: vec2f,
  // How many of its leaves are gone, from 0 to 1, and how many a pixel of the lamp holds, as `still_there` counts them. Then
  // how much of a pixel they have to cover.
  @location(4) @interpolate(flat) year: vec3f,
}

@vertex
fn throw_shadow(@builtin(vertex_index) corner: u32, @builtin(instance_index) at: u32) -> Cast {
  let page = pages[page_of_piece[at / ROWS_A_PIECE]];
  let tree = tree_in(rows[at]);
  let stay = stays[page.first + tree.row];
  var thrown: Cast;
  if !is_drawn(stay, page) { return thrown; }
  let plant = plant_of(tree.sort);
  let grown = grown_of(tree, plant, stay, page);
  let half = grown.half * page.metre;
  let side = vec2f(vec2u(corner, corner >> 1) & vec2u(1)) * 2 - 1;
  // A little behind the middle of the crown, so that the side of it which faces the lamp is lit. A crown that runs to a
  // point has its tip nearer to a high lamp than its lowest branches, by as much as the lamp is high.
  let down = dot(placed(stay, page).axes[2], shade.toward);
  let long = stretched(grown, down);
  // No part of it lies nearer to the lamp than its tip, and none further than its foot.
  let level = sqrt(max(1 - down * down, 0.01));
  let highest = down * grown.half_high / max(grown.half, 0.001);
  let leans = plant.leans * min(down / level, (highest + 0.5) / long);
  let place = side * vec2f(1, long) * REACHES;
  // What is solid throws its shadow with its back, so that all of its front is lit. So does a tuft of grass, which lets the
  // light through.
  let back = select(0.25, 0.75, plant.lies == AS_BLADES);
  let behind = place.y * leans - select(back, min(1 / level, highest + level), plant.solid * plant.leans > 0);
  thrown.at = drawn_for_lamp(grown.middle + half * mat3x3f(shade.right, shade.up, shade.toward) * vec3f(place, behind), shade);
  // The picture has its first row at the top of the crown. In a mirror the eye sees it as well.
  thrown.on_crown = vec2f(select(1.0, -1.0, (tree.chance & 1) == 1) * side.x, -side.y) * 0.5 + 0.5;
  thrown.which = picture_of(tree, plant);
  let cell = A_FLECK * page.metre;
  thrown.in_cells = side * vec2f(1, long) * half * REACHES / cell;
  // Flecks of no size are none. No light comes through a cactus, and a tuft of grass is as small as the cell of a fleck.
  let has_none = plant.solid > 0 || grown.half < LEAST_WITH_FLECKS;
  thrown.own = vec2f(select(cell * shade.per.x * shade.side, 0, has_none), f32(tree.chance & 0xfff));
  let in_a_pixel = leaves_in_a_pixel(2 * half * shade.per.x * shade.side);
  thrown.year = vec3f(in_year(tree, plant, stay, page).gone, in_a_pixel, least_of(plant));
  return thrown;
}

// The stem: a strip that turns its broad side to the lamp.
@vertex
fn throw_stem(@builtin(vertex_index) corner: u32, @builtin(instance_index) at: u32) -> @builtin(position) vec4f {
  let page = pages[page_of_piece[at / ROWS_A_PIECE]];
  let tree = tree_in(rows[at]);
  let stay = stays[page.first + tree.row];
  if !is_drawn(stay, page) { return vec4f(0); }
  let plant = plant_of(tree.sort);
  if plant.thick == 0 { return vec4f(0); }
  let grown = grown_of(tree, plant, stay, page);
  let aside = cross(placed(stay, page).axes[2], shade.toward);
  let half = plant.thick * grown.half * page.metre * select(1.2, plant.top, corner > 1);
  let middle = select(grown.foot, grown.top, corner > 1);
  let side = select(-1.0, 1.0, (corner & 1) == 1);
  return drawn_for_lamp(middle + side * half * aside / max(length(aside), 0.01), shade);
}

@fragment
fn keep(thrown: Cast) {
  let covers = textureSample(leaves, smoothly, thrown.on_crown, thrown.which).a;
  let skin = textureSample(skins, smoothly, thrown.on_crown, thrown.which);
  let gone = thrown.year.x;
  // The wood of a bare crown throws a net of thin shadows. From afar its picture shows every twig too wide, so there only the
  // middle of each one counts.
  if skin.w * saturate(8 * gone) >= 0.5 + 0.4 * thrown.year.y { return; }
  let leafy = still_there(covers, skin.z / max(covers, 0.001), gone, thrown.year.y);
  if leafy < thrown.year.z || is_fleck(thrown) { discard; }
}

// Between the leaves the lamp shines through, and lays round flecks of light on the ground. Each lies in a cell of its own,
// so many metres wide.
const A_FLECK = 0.34;
// Half as wide as the smallest crown with such flecks, in metres.
const LEAST_WITH_FLECKS = 1.0;

// There are more of them toward the rim of a crown, where it is thin. One of a few pixels of the lamp would only flicker.
fn is_fleck(thrown: Cast) -> bool {
  let cell = floor(thrown.in_cells);
  let dice = strewn(vec3u(vec3i(vec3f(cell, thrown.own.y)) + 4096));
  let more = strewn(vec3u(vec3i(vec3f(cell, thrown.own.y)) + 8192));
  let rim = length(thrown.on_crown - 0.5) * 2;
  let radius = mix(0.12, 0.3, dice.x * dice.x) * smoothstep(14.0, 26.0, thrown.own.x);
  let middle = 0.5 + (more.xy - 0.5) * (1 - 2 * radius);
  return dice.y < mix(0.3, 0.75, rim * rim) && distance(thrown.in_cells - cell, middle) < radius;
}
