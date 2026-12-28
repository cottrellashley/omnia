// The sheet under the cloud: dark, or paper where the Sun lights it. And the stars.

struct Sheet {
  @builtin(position) place: vec4f,
  @location(0) pixel: vec2f,
}

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> Sheet {
  let at = vec2f(f32(corner & 1) * 4 - 1, f32(corner >> 1) * 4 - 1);
  return Sheet(vec4f(at, 0, 1), at * sky.half_screen);
}

@fragment
fn shown(sheet: Sheet) -> @location(0) vec4f {
  let uv = sheet.pixel / (1300 * sky.pen);
  let ragged = textureSampleLevel(blots, smooth_out, uv, 0).r - 0.5;
  let lit = lit_at(sheet.pixel);
  let grain = textureLoad(blots, vec2i(sheet.place.xy) & vec2i(255), 0).b - 0.5;
  let under = sheet_at(lit + 0.045 * ragged * step(0.001, lit) * step(lit, 0.999)) * (1 + mix(0.10, 0.02, lit) * grain);
  // The young Sun shines on what is round it.
  let glow = sky.burns * exp(-length(sheet.pixel - sky.sun) / sky.a_unit * 1.25) * 0.32 * (1 - lit);
  return vec4f(under + vec3f(1.0, 0.62, 0.30) * glow, 1);
}

// The stars are so far off that nearing does not move them. They turn with the view.
struct Star {
  @builtin(position) place: vec4f,
  @location(0) off: vec2f,
  @location(1) @interpolate(flat) radius: f32,
  @location(2) @interpolate(flat) ink: vec4f,
}

@vertex
fn starred(@builtin(instance_index) nth: u32, @builtin(vertex_index) corner: u32) -> Star {
  let seed = nth * 5u + 90001u;
  let height = 2 * chance(seed) - 1;
  let angle = TURN * chance(seed + 1u);
  let way = vec3f(sqrt(1 - height * height) * vec2f(cos(angle), sin(angle)), height);
  let far = length(sky.half_screen) * 1.15;
  let at = vec2f(dot(way, sky.right), dot(way, sky.up)) * far;
  let bright = pow(chance(seed + 2u), 5.0);
  let radius = (0.75 + 2.1 * bright) * sky.pen;
  let shown = sky.stars * (1 - smoothstep(0.02, 0.25, lit_at(at)));
  if (dot(way, sky.toward) > 0 || shown <= 0.01) { return Star(NOWHERE, vec2f(0), 0, vec4f(0)); }
  // A bright star has four short points, which are a mark of the hand.
  let off = (vec2f(f32(corner & 1u), f32(corner >> 1u)) * 2 - 1) * (radius * 4.4 + 1);
  let tone = mix(vec3f(0.72, 0.80, 1.0), vec3f(1.0, 0.90, 0.76), chance(seed + 3u));
  let breath = 1 - 0.22 * (0.5 + 0.5 * sin(TURN * (sky.beat * f32(1u + nth % 3u) + chance(seed + 4u))));
  return Star(vec4f((at + off) / sky.half_screen, 0.5, 1), off, radius, vec4f(tone, (0.42 + 0.58 * bright) * shown * breath));
}

@fragment
fn sparkled(star: Star) -> @location(0) vec4f {
  let far = length(star.off);
  let reach = select(0.0, 4.2 * star.radius, star.radius > 1.7 * sky.pen);
  let arm = min(abs(star.off.x), abs(star.off.y));
  let out = max(abs(star.off.x), abs(star.off.y));
  let points = clamp(0.55 * sky.pen * (1 - out / max(reach, 0.01)) + 0.35 - arm, 0, 1) * step(out, reach);
  let cover = max(clamp(star.radius + 0.5 - far, 0, 1), points) * star.ink.a;
  return vec4f(star.ink.rgb * cover, cover);
}
