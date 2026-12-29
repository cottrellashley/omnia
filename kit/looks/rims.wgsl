// The low rim round a flat roof. It has no shape of its own: the roof is one flat face that lies as high as the top of the
// rim, and each pixel finds out whether the eye meets that top, the inner side of the rim, or the roof that lies deeper.

// How wide the top of a rim is, in metres.
const RIM_WIDE = 0.32;

// How far a spot of a roof is from each side of its face that has a rim, in metres. The other sides are far off.
fn from_rims(at: vec2f, on: OnRoof) -> vec4f {
  return on.sides * vec3f(at, -1);
}

fn with_rim(roof: Painted, on: OnRoof) -> Painted {
  let pixel = max(on.pixel.x, on.pixel.y);
  let seen = 1 - smoothstep(0.7, 1.4, pixel);
  if on.rim == 0 || seen == 0 { return roof; }
  let inside = max(from_rims(on.at, on), vec4f(0));
  // How wide the pixel is across each side.
  let wide = abs(on.sides[0]) * on.pixel.x + abs(on.sides[1]) * on.pixel.y + 0.0001;
  // On its way down to the roof the eye gets nearer to some sides and leaves others behind, and so does the light on its way
  // up to the lamp.
  let down = on.sides * vec3f(on.rim * on.behind, 0);
  let up = on.sides * vec3f(on.rim * on.lamp.xy / max(on.lamp.z, 0.15), 0);
  let foot = RIM_WIDE - down;
  let begins = max(foot, vec4f(RIM_WIDE));

  let top = most_of(lying_between(inside, wide, vec4f(0), vec4f(RIM_WIDE)));
  let sides = lying_between(inside, wide, vec4f(RIM_WIDE), begins);
  let side = min(most_of(sides), 1 - top);
  let shade = most_of(lying_between(inside, wide, begins, foot - up));
  let deck = 1 - top - side;

  // Less of the sky reaches the corner between the roof and its rim.
  let near = 1 - smoothstep(0, 1.6, least_of(inside + down) - RIM_WIDE);
  // Where the eye looks into a corner of the rim, it meets the side that it comes to first.
  let after = select(vec4f(9), (inside - RIM_WIDE) / max(-down, vec4f(0.001)), down < vec4f(0));
  let met = select(vec4f(0), sides, after <= vec4f(least_of(after)));
  let lamp = saturate((on.sides * vec3f(on.lamp.xy, 0)) / max(on.lamp.z, 0.15));
  let stone = rim_of(on).colour;
  var result = Painted(
    roof.colour * deck + stone * top + mix(on.walls, vec3f(0.3), 0.3) * 0.9 * side,
    roof.glass * deck,
    roof.gives * deck,
    mix(1, roof.open * (1 - 0.3 * near), deck),
    roof.lamp * max(deck - shade, 0) + top + dot(lamp, met) / max(dot(met, vec4f(1)), 0.001) * side,
  );

  // Where the eye looks down over an edge of the top there is a line of the pen, and a finer one where the top is folded down.
  let edge = lying_between(inside, wide, vec4f(RIM_WIDE), vec4f(RIM_WIDE + on.pen)) * select(vec4f(0.5), vec4f(1), down > vec4f(0));
  result = covered_by(result, vec3f(0), most_of(edge) * line_at_an_edge(on.rim, on.pen) * on.inked);
  return mixed(roof, result, seen);
}

// How much of what a pixel shows of a roof lies between two lines beside each side. The pixel is so far inside and so wide.
fn lying_between(inside: vec4f, wide: vec4f, begins_at: vec4f, to: vec4f) -> vec4f {
  let begins = max(inside - wide / 2, vec4f(0));
  let ends = inside + wide / 2;
  return saturate((min(ends, to) - max(begins, begins_at)) / (ends - begins));
}

fn most_of(all: vec4f) -> f32 {
  return max(max(all.x, all.y), max(all.z, all.w));
}

fn least_of(all: vec4f) -> f32 {
  return min(min(all.x, all.y), min(all.z, all.w));
}
