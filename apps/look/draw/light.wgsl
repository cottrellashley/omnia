// The light, worked once for the whole picture. It turns the washes into the colours of a sheet. Shade is a thin cool
// wash that is laid over the colour, and strokes do the rest.

@group(1) @binding(0) var washes: texture_2d<f32>;
@group(1) @binding(1) var facings: texture_2d<f32>;
@group(1) @binding(2) var depths: texture_depth_2d;
@group(1) @binding(3) var shades: texture_depth_2d;
@group(1) @binding(4) var in_shade: sampler_comparison;

// The dark sheet, and the colour of a lamp behind a window.
const NIGHT = vec3f(0.045, 0.058, 0.11);
const LAMP = vec3f(1.0, 0.80, 0.44);

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(f32(corner & 1) * 4 - 1, f32(corner >> 1) * 4 - 1, 0, 1);
}

@fragment
fn lit(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let here = vec2i(pixel.xy);
  let depth = textureLoad(depths, here, 0);
  if (depth >= 1) { return vec4f(mix(NIGHT, eye.tint, eye.day), 0); }
  let wash = textureLoad(washes, here, 0);
  let packed = textureLoad(facings, here, 0);
  let facing = normalize(packed.xyz * 2 - 1);
  let from_middle = vec2f(pixel.x - eye.half_inner.x, eye.half_inner.y - pixel.y);
  let metres = from_middle * eye.half_screen.y / eye.half_inner.y / eye.a_metre;
  let place = eye.middle + eye.right * metres.x + eye.up * metres.y + eye.toward * (1 - 2 * depth) * eye.reach;

  let toward_lamp = dot(facing, eye.lamp);
  // A crown is one soft mass, so its own leaves throw no shadow on it.
  let is_leaves = packed.w > 0.2 && packed.w < 0.5;
  let on_lamp = eye.to_lamp * vec4f(place + facing * select(0.1, 0.9, is_leaves), 1);
  let uv = vec2f(on_lamp.x, -on_lamp.y) * 0.5 + 0.5;
  let pixel_of_lamp = 1.0 / f32(textureDimensions(shades).x);
  var open = 0.0;
  for (var tap = 0; tap < 4; tap++) {
    let aside = vec2f(f32(tap & 1) - 0.5, f32(tap >> 1) - 0.5) * 1.6 * pixel_of_lamp;
    open += 0.25 * textureSampleCompareLevel(shades, in_shade, uv + aside, on_lamp.z - 0.0008);
  }
  let own = smoothstep(0.0, 0.2, toward_lamp);
  // Without a lamp the light comes from the whole sky, and only faces that look down are a little dimmer.
  let direct = mix(0.62 + 0.38 * facing.z, own * open, eye.sharp);
  let ground = step(0.8, packed.w);

  let cool = mix(vec3f(0.80, 0.83, 0.915), vec3f(0.875, 0.895, 0.955), ground);
  let by_day = eye.tint * wash.rgb * mix(cool, vec3f(1), direct);
  // At night the sheet is dark. What the moon reaches is a little brighter, and keeps a trace of its colour.
  let grey = dot(wash.rgb, vec3f(0.3, 0.5, 0.2));
  let pale = mix(vec3f(grey), wash.rgb, 0.6);
  let by_night = NIGHT * (0.55 + 0.45 * direct) + pale * pale * vec3f(0.075, 0.11, 0.19) * (0.2 + 0.8 * direct);
  var colour = mix(by_night, by_day, eye.day);
  // Lamps are lit behind some windows as the sheet grows dark.
  colour = mix(colour, LAMP, wash.a * smoothstep(0.78, 0.45, dot(eye.tint, vec3f(0.3, 0.5, 0.2))));
  // The fourth number tells the pen how deep in shade the ground lies here.
  return vec4f(colour, (1 - open) * eye.sharp * ground);
}
