// Asks the rule of the street lamps about one spot of a street after the other.

struct Question {
  // How wide the street is, how far along it the spot lies, how far to the left of its middle, and how wide a pixel is there,
  // all in metres.
  street: vec4f,
  // How far the lamps have come out that throw a light of their own, and how long the street is. The others count nothing.
  more: vec4f,
}

@group(0) @binding(0) var<storage, read> questions: array<Question>;
@group(0) @binding(1) var<storage, read_write> answers: array<f32>;
// The looks of the grounds name these. Nothing here reads them, so nothing is bound to them.
@group(0) @binding(2) var round_again: sampler;
@group(0) @binding(3) var brick: texture_3d<f32>;
@group(0) @binding(4) var ranges: texture_3d<f32>;
@group(0) @binding(5) var cells: texture_3d<f32>;

@compute @workgroup_size(64)
fn ask(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x];
  var spot: Spot;
  spot.own = asked.street.yz;
  spot.fine = vec2f(asked.street.w);
  spot.wide = asked.street.x;
  spot.long = asked.more.y;
  spot.pixel = asked.street.w;
  answers[at.x] = lamps_over(ASPHALT, spot, asked.more.x);
}
