// Asks the functions of the look one question after the other, and writes each answer down. A question is eight numbers,
// and an answer is four.

struct Question {
  first: vec4f,
  second: vec4f,
}

@group(0) @binding(0) var<storage, read> questions: array<Question>;
@group(0) @binding(1) var<storage, read_write> answers: array<vec4f>;
// The theme that is asked about. Only what lays washes reads it.
@group(0) @binding(2) var<uniform> theme: Theme;

// A colour: red, green and blue. Then 1 for a thing that stands on the ground, and 0 for the ground itself.
@compute @workgroup_size(64)
fn wash(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x].first;
  answers[at.x] = vec4f(wash_of(asked.rgb, asked.a > 0, theme), 1);
}

// A colour, then how squarely the light falls, how open the sky is, how far the side faces up, how high the lamp stands,
// and how much of the lamp is hidden.
@compute @workgroup_size(64)
fn light(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x];
  let falls = asked.first.a;
  let given = asked.second;
  let wash = wash_of(asked.first.rgb, true, theme);
  let lit = in_light(wash, falls, 1 - given.w, given.x, given.y, given.z, vec3f(1), theme);
  answers[at.x] = vec4f(lit, 1);
}

// How much further what lies behind is, and how wide a pixel is there, in metres.
@compute @workgroup_size(64)
fn edge(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x].first;
  answers[at.x] = vec4f(line_at_an_edge(asked.x, asked.y), 0, 0, 1);
}

// The angle between two sides, in radians, and how wide a pixel is there, in metres.
@compute @workgroup_size(64)
fn fold(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x].first;
  let other = vec3f(sin(asked.x), 0, cos(asked.x));
  answers[at.x] = vec4f(line_at_a_fold(vec3f(0, 0, 1), other, asked.y), 0, 0, 1);
}

// How high the lamp stands, as the sine of its height.
@compute @workgroup_size(64)
fn ink(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  answers[at.x] = vec4f(ink_at(questions[at.x].first.x, theme), 1);
}

// How high the lamp of the sky stands, as the sine of its height. The answer is how many of the lamps on the ground are lit.
@compute @workgroup_size(64)
fn lamps(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  answers[at.x] = vec4f(lamps_lit(questions[at.x].first.x, theme), 0, 0, 1);
}

// How many metres lie across the picture.
@compute @workgroup_size(64)
fn things(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  answers[at.x] = vec4f(ink_of_things(questions[at.x].first.x), 0, 0, 1);
}

// How light the strokes of the wind are there, how much of a lighter stroke, and how near the shore is. It is day.
@compute @workgroup_size(64)
fn water(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x].first;
  answers[at.x] = vec4f(water_wash(asked.xy, asked.z, 1, 0.6, theme), 1);
}

// Living land as a satellite saw it. The answers are its colour from space, and the one that it has in ink.
@compute @workgroup_size(64)
fn from_space(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  answers[at.x] = vec4f(land_from_space(questions[at.x].first.rgb), 1);
}

@compute @workgroup_size(64)
fn in_ink(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  answers[at.x] = vec4f(land_in_ink(questions[at.x].first.rgb), 1);
}
