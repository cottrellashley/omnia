// Asks for the climate of one place after another, and writes each answer down.

struct Question {
  // A place on a ball of radius 1. The last number says how far the date has gone from the one map to the other.
  at: vec4f,
  before: u32,
  after: u32,
}

@group(0) @binding(0) var<storage, read> questions: array<Question>;
@group(0) @binding(1) var<storage, read_write> answers: array<vec4f>;
@group(0) @binding(2) var climates: texture_2d_array<f32>;
@group(0) @binding(3) var round_again: sampler;

@compute @workgroup_size(64)
fn ask(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x];
  let told = climate_at(asked.at.xyz, ClimateMaps(asked.before, asked.after, asked.at.w, 1));
  answers[at.x] = vec4f(told.coldest, told.warmest, told.rain, 1);
}
