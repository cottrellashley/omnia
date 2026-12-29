// Asks what the kit makes of the top of a block of houses, for each pixel of a picture. The answers are numbers.

struct Asked {
  // The spot of the block that the first pixel shows, along the block and across it, in metres from its middle.
  begins: vec2f,
  // What lies one metre under its top is seen so far along it and across it.
  behind: vec2f,
  // How far along the block and across it a pixel to the right lies, and then one below.
  right: vec2f,
  below: vec2f,
  // The way to the lamp: along the block, across it, and up.
  lamp: vec3f,
  // How high the block is, in metres.
  high: f32,
  roof: vec3f,
  // For how large a pixel the houses are drawn, in metres. Those of the picture may be smaller.
  pixel: f32,
  walls: vec3f,
  // How deep a row of its houses is, in metres.
  deep: f32,
  // So many pixels lie in a row.
  across: u32,
  seed: i32,
  // How wide a line of the pen is, in pixels, and how much of the picture is ink and colour.
  pen: f32,
  inked: f32,
  // How many of its roofs slope, as a share, and whether a row lies on its middle.
  slopes: f32,
  is_odd: u32,
}

@group(0) @binding(0) var<uniform> asked: Asked;
@group(0) @binding(1) var<storage, read_write> answers: array<Painted>;
@group(0) @binding(2) var round_again: sampler;
@group(0) @binding(3) var brick: texture_3d<f32>;
@group(0) @binding(4) var ranges: texture_3d<f32>;
@group(0) @binding(5) var cells: texture_3d<f32>;
// The rows of some solids, as a page gets them. The faces are named by the same file, and nobody asks for them here.
@group(0) @binding(6) var<storage, read> solids: array<Solid>;
@group(0) @binding(7) var<storage, read> faces: array<Face>;

override CLOSE: bool;

fn rows_there() -> Rows {
  return Rows(asked.seed, asked.high, asked.pixel, asked.deep, asked.is_odd == 1, asked.slopes, asked.pen, asked.inked);
}

@compute @workgroup_size(8, 8)
fn roofs(@builtin(global_invocation_id) nth: vec3u) {
  let place = nth.y * asked.across + nth.x;
  if nth.x >= asked.across || place >= arrayLength(&answers) { return; }
  var on: OnRoof;
  on.at = asked.begins + f32(nth.x) * asked.right + f32(nth.y) * asked.below;
  on.pixel = vec2f(asked.pixel);
  on.colour = asked.roof;
  on.walls = asked.walls;
  on.seed = asked.seed;
  on.own = strewn(vec3i(on.seed, 1, 1));
  on.is_level = true;
  on.behind = asked.behind;
  on.lamp = asked.lamp;
  answers[place] = roofs_of_block(on, rows_there(), transpose(mat2x2f(asked.right, asked.below)));
}

// Which house stands at each spot: where it begins and ends, how far its roof lies under the top, whether it is a yard, which
// way the ridge of its roof is crossed, and how much more light the roof has there than a level one.
@compute @workgroup_size(8, 8)
fn lots(@builtin(global_invocation_id) nth: vec3u) {
  let place = nth.y * asked.across + nth.x;
  if nth.x >= asked.across || place >= arrayLength(&answers) { return; }
  let at = asked.begins + f32(nth.x) * asked.right + f32(nth.y) * asked.below;
  let lot = lot_at(at, rows_there());
  let light = asked.lamp.xy / asked.lamp.z;
  let slant = slant_there(lot, at, -asked.behind, light, vec2f(1 / asked.pixel));
  answers[place] = Painted(vec3f(lot.begins, lot.ends.x), lot.ends.y, vec3f(lot.deep, f32(lot.is_yard), slant), lot.leans.x, lot.leans.y);
}

// What the eye meets behind each spot of the top: where it is, how far under the top, and the way that a wall faces there.
@compute @workgroup_size(8, 8)
fn met(@builtin(global_invocation_id) nth: vec3u) {
  let place = nth.y * asked.across + nth.x;
  if nth.x >= asked.across || place >= arrayLength(&answers) { return; }
  let at = asked.begins + f32(nth.x) * asked.right + f32(nth.y) * asked.below;
  let met = met_on_row(at, -asked.behind, vec2f(1), rows_there());
  answers[place] = Painted(vec3f(met.at, met.deep), 0, vec3f(met.faces, 0), 0, 0);
}

// What the chip reads out of the row of each solid.
@compute @workgroup_size(8, 8)
fn told(@builtin(global_invocation_id) nth: vec3u) {
  if nth.y > 0 || nth.x >= arrayLength(&solids) { return; }
  let solid = solids[nth.x];
  let odd = select(0.0, 1.0, rows_are_odd(solid));
  // A number of a small kind holds 24 bits, and that is all a seed has.
  answers[nth.x] = Painted(vec3f(row_deep(solid), middle_of_rows(solid), odd), roofs_slope(solid), vec3f(f32(seed_of(solid)), area_of(solid), walls_end(solid)), 0, 0);
}
