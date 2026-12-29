// One sort of ground by itself, on a level plain without end, in the light of ink and colour.

struct Asked {
  // The place in the middle of the picture on the pattern of the ground, in metres, as a page of the engine tells it: less
  // some squares of 6,144 m. Then how many metres its shorter side shows, and how far the eye leans back: the cosine of that.
  middle: vec2f,
  width: f32,
  leans: f32,
  // The way to the lamp: to the right, away from the eye, and up.
  lamp: vec3f,
  look: u32,
  size: vec2f,
  // Whether the colour alone is wanted, without light.
  is_bare: u32,
  // The place in the middle once more, less all the times that it holds 96 m.
  close: vec2f,
  // How many of those squares were left out.
  squares: vec2f,
  // How far the year has come, as `Spot` tells it.
  year: vec4f,
}

@group(0) @binding(0) var<uniform> asked: Asked;
@group(0) @binding(1) var<uniform> theme: Theme;
@group(0) @binding(2) var round_again: sampler;
@group(0) @binding(3) var brick: texture_3d<f32>;
@group(0) @binding(4) var ranges: texture_3d<f32>;
@group(0) @binding(5) var cells: texture_3d<f32>;
@group(1) @binding(0) var prints: texture_2d_array<f32>;
@group(1) @binding(1) var plates: texture_2d_array<f32>;

@vertex
fn whole(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1, 0, 1);
}

@fragment
fn draw(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let pixel = asked.width / min(asked.size.x, asked.size.y);
  let aside = (at.xy - asked.size / 2) * vec2f(1, -1) * pixel;
  let from_middle = vec2f(aside.x, aside.y / asked.leans);
  let place = asked.middle + from_middle;
  // Looking down by one metre, the eye comes so much further away from itself.
  let further = vec2f(0, sqrt(1 - asked.leans * asked.leans) / asked.leans);
  let ground = look_at(asked.look, Spot(place, asked.close + from_middle, place + 6144 * asked.squares, place, vec2f(pixel), 0, 0, pixel, asked.width, 0.37, further, asked.year, vec2f(0.8, 0.6)));
  if asked.is_bare == 1 { return vec4f(ground.colour, 1); }
  let faces = normalize(vec3f(-ground.leans, 1));
  let falls = max(dot(faces, asked.lamp), 0);
  let wash = wash_of(ground.colour, false, theme);
  let lit = in_light(wash, falls, 1, 1, faces.z, asked.lamp.z, vec3f(1, 0.97, 0.9), theme);
  // Open water has no ink. There that number tells how much of its waves shows through the strokes of the wind.
  let ink = select(ground.ink, 0, wet_in(ground.gloss) >= 1);
  let inked = mix(lit, ink_at(asked.lamp.z, theme), ink * theme.ink.a);
  return vec4f(inked, 1);
}
