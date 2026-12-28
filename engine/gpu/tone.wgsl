// The last pass of a picture. It takes the light that the passes before it have worked out, and writes it as a screen
// shows it.

@group(0) @binding(0) var light: texture_2d<f32>;

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  // One triangle that is large enough to cover the picture.
  return vec4f(f32(corner & 1) * 4 - 1, f32(corner >> 1) * 4 - 1, 0, 1);
}

@fragment
fn shown(@builtin(position) place: vec4f) -> @location(0) vec4f {
  return vec4f(as_shown(textureLoad(light, vec2i(place.xy), 0).rgb), 1);
}

// From an amount of light to the number that a screen makes that light from (sRGB).
fn as_shown(light: vec3f) -> vec3f {
  let clear = saturate(light);
  return select(1.055 * pow(clear, vec3f(1 / 2.4)) - 0.055, 12.92 * clear, clear <= vec3f(0.0031308));
}
