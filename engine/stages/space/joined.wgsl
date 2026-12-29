// Puts the glow together. One pixel out of every block is new. The others are taken from the picture before, from
// where the same matter lay in it.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<uniform> parts: Parts;
@group(0) @binding(2) var fresh: texture_2d<f32>;
@group(0) @binding(3) var before: texture_2d<f32>;
@group(0) @binding(4) var depths: texture_depth_2d;
@group(0) @binding(5) var between: sampler;

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1, 0, 1);
}

@fragment
fn joined(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let spot = floor(pixel.xy);
  let place = (spot - parts.spot) / parts.block;
  let first = floor(place);
  let share = place - first;
  if (all(share == vec2f(0))) { return textureLoad(fresh, vec2u(first), 0); }

  // The new pixels round this one count where they lie before a surface as it does, or before none as it does.
  let has_surface = nothing_behind(vec2u(spot), depths, eye) > 0;
  var sum = vec4f();
  var counted = 0.0;
  var least = 1e30;
  var most = 0.0;
  // The light of those of them that have a past, and the light that the picture before has in the same places.
  var new_there = vec3f();
  var old_there = vec3f();
  for (var one = 0u; one < 4; one += 1) {
    let step = vec2f(f32(one & 1), f32(one >> 1));
    let weights = mix(1 - share, share, step);
    let counts = weights.x * weights.y;
    let at = first + step;
    if (counts == 0 || any(at < vec2f(0)) || any(at >= parts.size)) { continue; }
    if ((nothing_behind(vec2u(parts.block * at + parts.spot), depths, eye) > 0) != has_surface) { continue; }
    let light = textureLoad(fresh, vec2u(at), 0);
    sum += counts * light;
    counted += counts;
    let bright = brightness(light.rgb);
    least = min(least, bright);
    most = max(most, bright);
    let was = was_at(parts.block * at + parts.spot);
    if (was.z == 0) { continue; }
    new_there += counts * light.rgb;
    old_there += counts * kept(was.xy).rgb;
  }
  let was = was_at(spot);
  if (was.z == 0) {
    // It has just come into the picture.
    return select(vec4f(0, 0, 0, 1), sum / max(counted, 1e-6), counted > 0);
  }
  // The light of the same matter changes a little from picture to picture, as its stars melt into each other, it cools, or
  // the eye gets used to more. The new pixels tell by how much, for each of the three colours. Without that, they would
  // stand out from the others as a fine weave.
  let told = clamp(new_there / max(old_there * parts.brighter, vec3f(1e-9)), vec3f(1 / CHANGES), vec3f(CHANGES));
  let past = sharp(was.xy);
  let old = vec4f(past.rgb * parts.brighter * select(vec3f(1), told, old_there > vec3f(0)), past.a);
  // What lay behind a surface until now was dark there, and what lies behind one now was not.
  let bright = brightness(old.rgb);
  let was_hidden = bright < HIDDEN * least;
  let is_hidden = has_surface && bright > most / HIDDEN;
  if (counted > 0 && (was_hidden || is_hidden)) { return sum / counted; }
  return old;
}

// Where the matter behind a pixel of the glow lay in the picture before, in pixels of its glow. The last number is 0 where
// it was not in that picture.
fn was_at(spot: vec2f) -> vec3f {
  let at = ((spot + 0.5) / (eye.pixels / 2) * 2 - 1) * vec2f(1, -1);
  let way = vec3f(at * eye.reach * eye.perspective, 1);
  let near = clamp(dot(parts.matter, way), parts.near.x, parts.near.y);
  let line = vec4f(way, near);
  let away = dot(parts.away, line);
  if (away <= 0) { return vec3f(0); }
  let then = vec2f(dot(parts.right, line), dot(parts.up, line)) / away / parts.leaned;
  return vec3f((then * vec2f(1, -1) + 1) / 2 * parts.was, select(0.0, 1.0, all(abs(then) <= vec2f(1))));
}

// The picture before, between its pixels.
fn kept(at: vec2f) -> vec4f {
  let place = clamp(at, vec2f(0.5), floor(parts.was) - 0.5) / vec2f(textureDimensions(before));
  return textureSampleLevel(before, between, place, 0);
}

// The same, and sharper. A straight mean of four would blur the glow a little more with every
// picture that takes it over. So this follows a curve through four pixels each way (E. Catmull and R. Rom, "A class of local
// interpolating splines", 1974). The middle two are read at once, and the corners add too little to be read at all. No more
// comes of it than the pixels round it hold.
fn sharp(at: vec2f) -> vec4f {
  let room = vec2f(textureDimensions(before));
  let last = floor(parts.was) - 0.5;
  let middle = floor(at - 0.5) + 0.5;
  let f = at - middle;
  let first = f * (-0.5 + f * (1 - 0.5 * f));
  let second = 1 + f * f * (-2.5 + 1.5 * f);
  let third = f * (0.5 + f * (2 - 1.5 * f));
  let fourth = f * f * (-0.5 + 0.5 * f);
  let inner = second + third;
  let near = clamp(middle - 1, vec2f(0.5), last) / room;
  let mid = clamp(middle + third / inner, vec2f(0.5), last) / room;
  let far = clamp(middle + 2, vec2f(0.5), last) / room;
  let weights = array(inner.x * inner.y, first.x * inner.y, fourth.x * inner.y, inner.x * first.y, inner.x * fourth.y);
  let spots = array(mid, vec2f(near.x, mid.y), vec2f(far.x, mid.y), vec2f(mid.x, near.y), vec2f(mid.x, far.y));
  var sum = vec4f();
  var all = 0.0;
  for (var one = 0; one < 5; one += 1) {
    sum += weights[one] * textureSampleLevel(before, between, spots[one], 0);
    all += weights[one];
  }
  var least = vec4f(1e30);
  var most = vec4f(0);
  for (var one = 0u; one < 4; one += 1) {
    let light = textureLoad(before, vec2u(clamp(middle + vec2f(f32(one & 1), f32(one >> 1)), vec2f(0.5), last)), 0);
    least = min(least, light);
    most = max(most, light);
  }
  return clamp(sum / all, least, most);
}

fn brightness(light: vec3f) -> f32 {
  return light.r + light.g + light.b;
}

// So many times darker than all that lies round it, a pixel was hidden. The glow itself is smoother than that.
const HIDDEN = 0.25;
// In one picture's time the light of matter changes by less than so many times.
const CHANGES = 1.5;
