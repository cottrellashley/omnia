// The dark of narrow places. Light from all round comes to a place only where nothing near it stands in the way.

@group(0) @binding(0) var<uniform> picture: Picture;
@group(1) @binding(0) var facings: texture_2d<f32>;
@group(1) @binding(1) var depths: texture_depth_2d;

// How many places are asked, and how far away the last of them lies, in widths.
const ASKED = 14;
const FURTHEST = 0.085;
// The angle from one to the next, a turn cut by the golden ratio, so that they lie evenly all round.
const ROUND = 2.399963;

fn point_of(pixel: vec2f) -> vec2f {
  return (pixel - picture.size / 2) * vec2f(1, -1) * picture.pixel;
}

fn place_at(pixel: vec2f, nearness: f32) -> vec3f {
  let toward = toward_of(nearness);
  return vec3f(point_of(pixel) * (1 - picture.perspective * toward), toward);
}

// This pass works at half the size of the picture, so one of its pixels stands for four.
@fragment
fn dark(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  let pixel = vec2i(corner.xy) * 2;
  let own = textureLoad(depths, pixel, 0);
  if (own <= 0) { return vec4f(1, 0, 0, 1); }
  let center = vec2f(pixel) + 0.5;
  let place = place_at(center, own);
  let facing = normalize(textureLoad(facings, pixel, 0).xyz);
  // Each pixel begins at an angle of its own, and the blur after this evens that out.
  let start = TURN * chance(u32(pixel.x / 2 % 4) + 4 * u32(pixel.y / 2 % 4));
  let near = 1 - picture.perspective * place.z;
  var hidden = 0.0;
  var weight = 0.0;
  for (var nth = 0; nth < ASKED; nth += 1) {
    // The nearest are asked closest together, so that the dark is finest where two things touch.
    let share = (f32(nth) + 0.5) / f32(ASKED);
    let away = FURTHEST * share * share + 2.0 * picture.pixel;
    let angle = start + ROUND * f32(nth);
    let asked = center + vec2f(cos(angle), sin(angle)) * away / picture.pixel;
    let there = vec2i(asked);
    if (any(there < vec2i(0)) || any(there >= vec2i(picture.size))) { continue; }
    let depth = textureLoad(depths, there, 0);
    weight += 1;
    if (depth <= 0) { continue; }
    let between = place_at(vec2f(there) + 0.5, depth) - place;
    let square = dot(between, between);
    let reach = 2.2 * away * near;
    // What stands far before it hides nothing, although it covers the place in the picture.
    let counts = saturate(1 - square / (reach * reach * 2.4));
    hidden += counts * saturate(dot(between, facing) / sqrt(square + 1e-9) - 0.08);
  }
  let open = saturate(1 - 1.55 * hidden / max(weight, 1));
  return vec4f(open, own, 0, 1);
}

@group(1) @binding(2) var darks: texture_2d<f32>;

// Evens out the angles at which the pixels began, over sixteen of them, and keeps to what lies equally near.
@fragment
fn even(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  let pixel = vec2i(corner.xy);
  let own = textureLoad(darks, pixel, 0);
  let size = vec2i(textureDimensions(darks));
  var sum = 0.0;
  var weight = 0.0;
  for (var y = -2; y < 2; y += 1) {
    for (var x = -2; x < 2; x += 1) {
      let there = clamp(pixel + vec2i(x, y), vec2i(0), size - 1);
      let other = textureLoad(darks, there, 0);
      let same = exp(-abs(toward_of(max(other.y, 1e-6)) - toward_of(max(own.y, 1e-6))) * 60);
      sum += other.x * (same + 1e-4);
      weight += same + 1e-4;
    }
  }
  return vec4f(sum / weight, own.y, 0, 1);
}
