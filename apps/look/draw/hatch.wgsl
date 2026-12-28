// The shade on the ground, as rows of strokes. No data holds them. They follow from a rule, and lie on the sheet of the
// picture, which slides and grows and never turns. So each keeps its place on the ground through every zoom.

@group(1) @binding(0) var washed: texture_2d<f32>;
@group(1) @binding(1) var smooth_out: sampler;

struct Rule {
  // Along the rows, and from one row to the next.
  along: vec2f,
  across: vec2f,
  // Between two rows, and the length of one stroke, in metres.
  step: f32,
  long: f32,
  // How far the rows that are new at this scale have come in, from 0 to 1.
  share: f32,
  width: f32,
  first_row: i32,
  first_stroke: i32,
  strokes_a_row: u32,
  octave: i32,
  // From the middle of the picture to where the first row and the first stroke begin, in metres.
  to_first: vec2f,
  spare: vec2f,
}

@group(2) @binding(0) var<uniform> rule: Rule;

struct Hatched {
  @builtin(position) place: vec4f,
  @location(0) side: f32,
  @location(1) half_width: f32,
  @location(2) uv: vec2f,
}

const PARTS = 4u;

@vertex
fn hatched(@builtin(instance_index) nth: u32, @builtin(vertex_index) corner: u32) -> Hatched {
  let row = rule.first_row + i32(nth / rule.strokes_a_row);
  let stroke = rule.first_stroke + i32(nth % rule.strokes_a_row);
  // Every second row was there already when the view was wider, and every second one of those before that.
  let halvings = min(countTrailingZeros(u32(row) | 0x40000000u), 12u);
  let own = u32(row >> halvings);
  let born = u32(rule.octave - i32(halvings) + 64);
  let bits = u32(chance(own * 31u + born * 7919u) * 4294967040.0);
  let is_new = halvings == 0;
  let grown = select(1.0, rule.share, is_new);
  // Rows start at places of their own. A row keeps its breaks as the view comes closer, and gets new ones between them.
  let start = f32(bits << halvings) / 4294967296.0;
  let before = select((bits << (max(halvings, 1u) - 1u)) >> 31u, 0u, is_new);

  let part = f32(corner >> 1u) / f32(PARTS);
  let side = f32(corner & 1u) * 2 - 1;
  let pixels = rule.long * eye.a_metre;
  let gap = 7 * eye.pen / pixels;
  let old_start = ((u32(stroke) ^ before) & 1u) == 0u;
  let old_end = !old_start;
  let gap_in = gap * select(rule.share, 1.0, old_start || is_new);
  let gap_out = gap * select(rule.share, 1.0, old_end || is_new);
  let t = mix(gap_in, 1 - gap_out, part * select(1.0, grown, is_new));

  let on_sheet = vec2f(
    rule.to_first.x + (f32(stroke - rule.first_stroke) + start + t) * rule.long,
    rule.to_first.y + f32(row - rule.first_row) * rule.step,
  );
  let wave = chance(own * 131u + born) * 6.28 + (f32(stroke) + start + t) * 2.1;
  let sway = 0.45 * eye.pen * sin(wave) + 0.6 * eye.pen * (chance(own * 17u + born * 3u) - 0.5);
  let middle = (rule.along * on_sheet.x + rule.across * on_sheet.y) * eye.a_metre + rule.across * sway;
  let taper = smoothstep(0, 0.10, part) * smoothstep(0, 0.22, 1 - part);
  // No two strokes were pressed alike.
  let press = 0.72 + 0.62 * chance(own * 53u + born * 11u + u32(stroke >> 1u) * 97u);
  let width = rule.width * eye.pen * (0.35 + 0.65 * taper) * mix(0.4, 1.0, grown) * press;
  let half_width = 0.5 * width;
  let at = middle + rule.across * side * (half_width + 1);
  let uv = (vec2f(middle.x, -middle.y) / eye.half_screen + 1) * 0.5;
  if (grown <= 0.02) { return Hatched(NOWHERE, 0, 0, vec2f(0)); }
  return Hatched(vec4f(at / eye.half_screen, 0.5, 1), side * (half_width + 1), half_width, uv);
}

@fragment
fn shaded(row: Hatched) -> @location(0) vec4f {
  let shade = textureSampleLevel(washed, smooth_out, row.uv, 0).a;
  let cover = clamp(row.half_width + 0.5 - abs(row.side), 0, 1) * min(1, 2 * row.half_width);
  let alpha = cover * smoothstep(0.35, 0.65, shade) * 0.8;
  if (alpha <= 0) { discard; }
  let ink = mix(vec3f(0.24, 0.31, 0.50), vec3f(0.25, 0.29, 0.44), step(0.56, dot(eye.tint, vec3f(0.3, 0.5, 0.2))));
  return vec4f(ink * alpha, alpha);
}
