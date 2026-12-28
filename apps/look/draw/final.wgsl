// The sheet itself. The washes are soft, so they are worked small and enlarged here. The paper keeps still.

@group(1) @binding(0) var washed: texture_2d<f32>;
@group(1) @binding(1) var smooth_out: sampler;
@group(1) @binding(2) var blots: texture_2d<f32>;

struct Sheet {
  @builtin(position) place: vec4f,
  @location(0) uv: vec2f,
}

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> Sheet {
  let at = vec2f(f32(corner & 1) * 4 - 1, f32(corner >> 1) * 4 - 1);
  return Sheet(vec4f(at, 0, 1), vec2f(at.x, -at.y) * 0.5 + 0.5);
}

@fragment
fn shown(sheet: Sheet) -> @location(0) vec4f {
  // The washes are laid a little to one side of the ink, away from the lamp, so the paper shines at the bright edges.
  let toward_lamp = vec2f(dot(eye.lamp, eye.right), -dot(eye.lamp, eye.up));
  let aside = 3.2 * eye.pen * toward_lamp / max(1.0, length(toward_lamp)) / (2 * eye.half_screen);
  let colour = textureSampleLevel(washed, smooth_out, sheet.uv + aside, 0).rgb;
  let grain = textureLoad(blots, vec2i(sheet.place.xy) & vec2i(255), 0).b - 0.5;
  return vec4f(colour * (1 + 0.022 * grain), 1);
}
