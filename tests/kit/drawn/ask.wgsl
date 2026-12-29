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
// The noise names these, and the rule of snow and ice by the date uses the noise. Nothing that is asked here reads them, so
// nothing is bound to them.
@group(0) @binding(3) var round_again: sampler;
@group(0) @binding(4) var brick: texture_3d<f32>;
@group(0) @binding(5) var ranges: texture_3d<f32>;
@group(0) @binding(6) var cells: texture_3d<f32>;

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

// What the date does to a ground, out of four of the numbers of `Dated`: the two of its season, how far that is evened out,
// and how much old ice there is. All of its lamps are lit here.
fn dated(season: vec2f, evened: f32, ice: f32) -> Dated {
  return Dated(vec3f(0, 0, 1), 1, season, evened, ice, 0);
}

// How high the lamp stands now and stood a quarter of a round before, how far north the place lies, and then 1 for ice on
// water, or 0 for snow. The answer is how high it stood when that was decided.
@compute @workgroup_size(64)
fn stood(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x].first;
  let lags = select(SNOW_LAGS, ICE_LAGS, asked.w > 0);
  answers[at.x] = vec4f(lamp_stood(dated(asked.xy, 0, 0), lags, asked.z), 0, 0, 1);
}

// The number of a place, how high the lamp stood, how far the rounds are evened out and how much old ice there is. Then what
// breaks the edge up there and how much, and how high the lamp can stand. The answer is how much of the spot is covered.
@compute @workgroup_size(64)
fn covered(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x];
  let date = dated(vec2f(asked.second.z, 0), asked.first.z, asked.first.w);
  let by = lies_by(asked.first.x, asked.first.y, SNOW_COLDER, date);
  answers[at.x] = vec4f(covers(by, asked.second.x, asked.second.y, date), 0, 0, 1);
}

// A colour and the number of its leaves, and then the two numbers of the season.
@compute @workgroup_size(64)
fn leaves(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x];
  answers[at.x] = vec4f(by_season(asked.first.rgb, asked.first.a, dated(asked.second.xy, 0, 0)), 1);
}

// A colour, and how much snow lies on it.
@compute @workgroup_size(64)
fn snow_on(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x].first;
  answers[at.x] = vec4f(snowed(asked.rgb, asked.a), 1);
}

// How much of its floor is seen at a place under water, and how deep it is, as two of its numbers. Then how many metres lower
// the sea stands. The answer is the light that its floor throws back, and how many metres of water lie over it.
@compute @workgroup_size(64)
fn floor_of_water(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x].first;
  var fallen = dated(vec2f(0), 0, 0);
  fallen.sea = -asked.z;
  let told = depth_of_water(asked.y);
  let share = tells_water(asked.y) * floor_seen(asked.x, told, fallen);
  answers[at.x] = vec4f(floor_shows(share), depth_at_date(told, fallen));
}

// The number of a place under water. The answer is the light that the water gives back with its mud, where it is blue without.
@compute @workgroup_size(64)
fn mud_in_water(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  answers[at.x] = vec4f(muddied(vec3f(0.01, 0.02, 0.06), questions[at.x].first.x), 1);
}

// The number of a place, how high the lamp of the sky stands there, how many of the lamps are lit, how many of those by day
// as well, and how many times as bright as they are they look.
@compute @workgroup_size(64)
fn town_lamps(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x].first;
  var date = dated(vec2f(0), 0, 0);
  date.lit = asked.z;
  answers[at.x] = vec4f(lamps_by_night(asked.x, asked.y, asked.w, questions[at.x].second.x, date), 1);
}

// The radius of a ground, in widths of the picture. The answer is how many times as bright as they are its lamps look.
@compute @workgroup_size(64)
fn look_of_lamps(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  answers[at.x] = vec4f(lamps_look(questions[at.x].first.x), 0, 0, 1);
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

// The mean colour of a ground, and then the one that it is to have. Then the tone that does that: how much lighter or darker,
// two numbers of the hue, and how far it counts.
@compute @workgroup_size(64)
fn tone_of(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x];
  let tone = tone_between(asked.first.rgb, asked.second.rgb);
  answers[at.x] = vec4f(tone.light, tone.red, tone.blue, tone.counts);
}

// A colour, and then a tone as above. Then the colour in that tone.
@compute @workgroup_size(64)
fn toned(@builtin(global_invocation_id) at: vec3u) {
  if at.x >= arrayLength(&questions) { return; }
  let asked = questions[at.x];
  let tone = asked.second;
  answers[at.x] = vec4f(in_tone(asked.first.rgb, Tone(tone.x, tone.y, tone.z, tone.w)), 1);
}
