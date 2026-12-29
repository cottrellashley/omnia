// Asks what the kit makes of a ground, for each pixel of a picture that looks straight down on it. The answers are numbers.

struct Asked {
  // The corner that the place counts from, which is a whole number of 96 m, and where the first pixel lies from there.
  corner: vec2f,
  begins: vec2f,
  // What the year does there, as `Spot` has it.
  year: vec4f,
  // How large a pixel is, how wide the way is and how long, in metres, and what the piece has by chance.
  pixel: f32,
  wide: f32,
  long: f32,
  chance: f32,
  // So many pixels lie in a row.
  across: u32,
  look: u32,
}

@group(0) @binding(0) var<uniform> asked: Asked;
@group(0) @binding(1) var<storage, read_write> answers: array<vec4f>;
@group(0) @binding(2) var round_again: sampler;
@group(0) @binding(3) var brick: texture_3d<f32>;
@group(0) @binding(4) var ranges: texture_3d<f32>;
@group(0) @binding(5) var cells: texture_3d<f32>;

@compute @workgroup_size(8, 8)
fn ask(@builtin(global_invocation_id) nth: vec3u) {
  let place = nth.y * asked.across + nth.x;
  if nth.x >= asked.across || place >= arrayLength(&answers) { return; }
  let close = asked.begins + vec2f(nth.xy) * asked.pixel;
  var spot: Spot;
  spot.at = asked.corner + close;
  spot.close = close;
  // A way begins at the corner and goes along the first axis.
  spot.own = close;
  spot.fine = vec2f(asked.pixel);
  spot.wide = asked.wide;
  spot.long = asked.long;
  spot.pixel = asked.pixel;
  spot.chance = asked.chance;
  spot.year = asked.year;
  let ground = ground_at(asked.look, spot);
  answers[place] = vec4f(ground.colour, ground.gloss);
}
