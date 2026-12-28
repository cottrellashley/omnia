// The last steps, as in a camera: what lies far from the middle of the picture is soft, what is very bright spreads a
// little, and all of it is brought into the range of a screen.

@group(0) @binding(0) var<uniform> picture: Picture;
@group(1) @binding(0) var source: texture_2d<f32>;
@group(1) @binding(1) var depths: texture_depth_2d;
@group(1) @binding(2) var between: sampler;
@group(1) @binding(3) var soft: texture_2d<f32>;
@group(1) @binding(4) var bright: texture_2d<f32>;
// The dots that glow. Each has been spread already by how far it lies from the middle, so the lens leaves them alone.
@group(1) @binding(6) var glows: texture_2d<f32>;

// The radius over which a point is spread, in widths. Far away it comes close to a limit, as with any lens.
const LENS = 0.011;

fn spread_at(depth: f32) -> f32 {
  if (depth <= 0) { return LENS; }
  let toward = toward_of(depth);
  return LENS * abs(picture.perspective * toward) / max(1 - picture.perspective * toward, 0.1);
}

// Half the size of the picture is enough for what is soft.
@fragment
fn soften(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  let pixel = vec2i(corner.xy) * 2;
  let own_depth = textureLoad(depths, pixel, 0);
  let own = spread_at(own_depth);
  var sum = textureLoad(source, pixel, 0).rgb;
  var weight = 1.0;
  if (own < 0.7 * picture.pixel) { return vec4f(sum, 0); }
  // Each pixel begins at an angle of its own, so that a thin line turns soft and not into a rope.
  let start = TURN * chance(u32(pixel.x) + 8191 * u32(pixel.y));
  for (var nth = 1; nth < 28; nth += 1) {
    let share = sqrt(f32(nth) / 27);
    let angle = start + 2.399963 * f32(nth);
    let away = own * share;
    let there = corner.xy * 2 + vec2f(cos(angle), sin(angle)) * away / picture.pixel;
    let at = clamp(vec2i(there), vec2i(0), vec2i(picture.size) - 1);
    let depth = textureLoad(depths, at, 0);
    // What is sharp and lies in front does not run out into what is soft behind it.
    let counts = select(0.0, 1.0, spread_at(depth) >= 0.8 * away || depth < own_depth);
    sum += textureLoad(source, at, 0).rgb * counts;
    weight += counts;
  }
  return vec4f(sum / weight, smoothstep(0.7, 2.2, own / picture.pixel));
}

// A quarter of the size, and only what is brighter than paper.
@fragment
fn brightest(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  var sum = vec3f(0);
  let size = vec2f(textureDimensions(source));
  for (var y = 0; y < 2; y += 1) {
    for (var x = 0; x < 2; x += 1) {
      let at = (corner.xy * 4 + vec2f(f32(x), f32(y)) * 2 - 1) / size;
      let colour = textureSampleLevel(source, between, at, 0).rgb + textureSampleLevel(glows, between, at, 0).rgb;
      let most = max(colour.r, max(colour.g, colour.b));
      sum += min(colour, vec3f(12)) * smoothstep(0.75, 1.8, most);
    }
  }
  return vec4f(sum / 4, 1);
}

fn spread(corner: vec2f, step: vec2f) -> vec4f {
  let size = vec2f(textureDimensions(source));
  var sum = vec3f(0);
  var weight = 0.0;
  for (var nth = -7; nth <= 7; nth += 1) {
    let away = f32(nth) * 1.5;
    let counts = exp(-away * away / 38) + 0.18 * exp(-abs(away) / 9);
    sum += textureSampleLevel(source, between, (corner + step * away) / size, 0).rgb * counts;
    weight += counts;
  }
  return vec4f(sum / weight, 1);
}

@fragment
fn spread_across(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  return spread(corner.xy, vec2f(picture.mark / picture.pixel, 0) * 0.9);
}

@fragment
fn spread_down(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  return spread(corner.xy, vec2f(0, picture.mark / picture.pixel) * 0.9);
}

// From an amount of light to what a screen can show. The bright end bends over, so that nothing bright turns flat.
fn toned(light: vec3f) -> vec3f {
  let most = max(light.r, max(light.g, light.b));
  let bent = 1 - exp(-1.18 * light);
  let whole = (1 - exp(-1.18 * most)) / max(most, 1e-5) * light;
  return mix(whole, bent, 0.65);
}

fn as_shown(light: vec3f) -> vec3f {
  let clear = saturate(light);
  return select(1.055 * pow(clear, vec3f(1 / 2.4)) - 0.055, 12.92 * clear, clear <= vec3f(0.0031308));
}

@fragment
fn shown(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  let at = corner.xy / picture.size;
  let sharp = textureLoad(source, vec2i(corner.xy), 0).rgb;
  let blurred = textureSampleLevel(soft, between, at, 0);
  // The soft picture has half the size, so it misses thin lines. A pixel that is sharp itself stays so.
  let own = smoothstep(0.7, 2.2, spread_at(textureLoad(depths, vec2i(corner.xy), 0)) / picture.pixel);
  var light = mix(sharp, blurred.rgb, min(blurred.a, own)) + textureLoad(glows, vec2i(corner.xy), 0).rgb;
  light += textureSampleLevel(bright, between, at, 0).rgb * 0.55;
  let point = (corner.xy - picture.size / 2) * picture.pixel;
  light *= 1 - 0.32 * smoothstep(0.35, 1.15, length(point));
  // Half a step of a screen either way, so that a slow change of colour never falls into bands.
  let grain = chance(u32(corner.x) + 8191 * u32(corner.y)) - 0.5;
  return vec4f(as_shown(toned(light)) + grain / 255, 1);
}

@group(1) @binding(5) var flat_picture: texture_2d<f32>;

fn bright_at(pixel: vec2i) -> f32 {
  let there = clamp(pixel, vec2i(0), vec2i(picture.size) - 1);
  return dot(textureLoad(flat_picture, there, 0).rgb, vec3f(0.3, 0.6, 0.1));
}

// Smooths the steps along an edge: where two sides differ, it reads along the line between them.
@fragment
fn smooth_edges(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  let pixel = vec2i(corner.xy);
  let here = textureLoad(flat_picture, pixel, 0).rgb;
  // A dot is round already, and is no edge.
  let dots = textureLoad(glows, pixel, 0).rgb;
  if (max(dots.r, max(dots.g, dots.b)) > 0.004) { return vec4f(here, 1); }
  let own = dot(here, vec3f(0.3, 0.6, 0.1));
  let right = bright_at(pixel + vec2i(1, 0));
  let left = bright_at(pixel - vec2i(1, 0));
  let below = bright_at(pixel + vec2i(0, 1));
  let above = bright_at(pixel - vec2i(0, 1));
  let corners = vec4f(bright_at(pixel + vec2i(1, 1)), bright_at(pixel + vec2i(-1, 1)), bright_at(pixel + vec2i(1, -1)), bright_at(pixel + vec2i(-1, -1)));
  let most = max(own, max(max(right, left), max(below, above)));
  let least = min(own, min(min(right, left), min(below, above)));
  if (most - least < max(0.03, 0.10 * most)) { return vec4f(here, 1); }
  let across = 2 * (right - left) + corners.x + corners.z - corners.y - corners.w;
  let down = 2 * (below - above) + corners.x + corners.y - corners.z - corners.w;
  let steep = max(length(vec2f(across, down)), 1e-4);
  let along = vec2f(-down, across) / steep;
  let size = picture.size;
  let near = textureSampleLevel(flat_picture, between, (corner.xy + along * 0.55) / size, 0).rgb + textureSampleLevel(flat_picture, between, (corner.xy - along * 0.55) / size, 0).rgb;
  let far = textureSampleLevel(flat_picture, between, (corner.xy + along * 1.5) / size, 0).rgb + textureSampleLevel(flat_picture, between, (corner.xy - along * 1.5) / size, 0).rgb;
  let mixed = (near * 0.36 + far * 0.14);
  return vec4f(mixed, 1);
}
