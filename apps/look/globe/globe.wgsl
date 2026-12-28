// The Earth as a ball: washes from the map, a dawn along the edge of the night, and rows of shade that go round it. All
// of its strokes are drawn by the pen. The text of the eye and of the dawn stands in front of this one.

@group(1) @binding(0) var map: texture_2d<f32>;
@group(1) @binding(1) var blots: texture_2d<f32>;
@group(1) @binding(2) var smooth_out: sampler;

struct Ball {
  @builtin(position) place: vec4f,
  // From the middle of the ball, in pixels.
  @location(0) off: vec2f,
}

const TURN = 6.2831853;
// How far the map tells the distance to the coast, in kilometres, and the radius of the Earth.
const FARTHEST = 600.0;
const EARTH = 6371.0;

@vertex
fn stood(@builtin(vertex_index) corner: u32) -> Ball {
  let off = (vec2f(f32(corner & 1u), f32(corner >> 1u)) * 2 - 1) * (eye.ball * eye.a_metre + 30 * eye.pen);
  let middle = seen(vec3f(0)).xy;
  return Ball(vec4f((middle + off) / eye.half_screen, 0.5, 1), off);
}

// The light at a height of the Sun over the ground, from night to day. The dawn is drawn broader than it is.
fn lit_over(high: f32) -> f32 { return clamp((high + 0.13) / 0.30, 0, 1); }

@fragment
fn drawn(ball: Ball) -> @location(0) vec4f {
  let radius = eye.ball * eye.a_metre;
  let far = length(ball.off);
  let angle = atan2(ball.off.y, ball.off.x);
  let round = radius + eye.pen * (0.5 * sin(2 * angle + 0.4) + 0.35 * sin(5 * angle + 2));
  let share = ball.off / radius;
  let rim = share / max(far / radius, 1e-3);
  if (far > round) {
    // The air, as two pale strokes that follow the edge where the Sun shines, and as one fine stroke round the night.
    let high = dot(rim.x * eye.right + rim.y * eye.up, eye.lamp);
    let day = smoothstep(-0.10, 0.50, high);
    let out = (far - round) / eye.pen;
    let press = 0.85 + 0.25 * sin(3 * angle + 1.3);
    let first = clamp((mix(0.55, 2.6, day) * press - abs(out - mix(1.0, 7.0, day))) * eye.pen + 0.5, 0, 1) * mix(0.34, 0.92, day);
    let second = clamp((0.75 * press - abs(out - 14.0)) * eye.pen + 0.5, 0, 1) * smoothstep(0.15, 0.75, high) * 0.7;
    let air = mix(vec3f(0.42, 0.55, 0.86), vec3f(0.70, 0.86, 0.985), day);
    let cover = max(first, second);
    return vec4f(air * cover, cover);
  }
  let near = sqrt(max(0, 1 - dot(share, share)));
  let place = eye.right * share.x + eye.up * share.y + eye.toward * near;
  let uv = vec2f(atan2(place.y, place.x) / TURN + 0.5, acos(clamp(place.z, -1, 1)) / (0.5 * TURN));
  let here = textureSampleLevel(map, smooth_out, uv, 0);
  let inland = (here.r - 0.5) * 2 * FARTHEST;
  // The blots lie on the ball and turn with it.
  let flat_spot = vec2f(place.x * 0.9 + place.z * 0.7, place.y * 0.9 - place.z * 0.6);
  let blot = textureSampleLevel(blots, smooth_out, flat_spot * 1.3, 0).rg;
  let fine = textureSampleLevel(blots, smooth_out, flat_spot * 3.7 + 0.4, 0).rg;

  let high = dot(place, eye.lamp);
  let lit = lit_over(high + 0.035 * (blot.r - 0.5));
  let sheet = sheet_at(lit);
  let is_land = inland > 0;
  // How many pixels of the picture it is to the coast.
  let to_coast = abs(inland) / EARTH * radius * max(near, 0.25);

  // The wash stops a little short of the stroke and gathers there.
  let gap = select(1.0 + 1.6 * fine.g, 0.4 + 1.1 * fine.g, is_land) * eye.pen;
  let laid = smoothstep(gap - 0.7, gap + 0.7, to_coast);
  let gathered = 1 - smoothstep(gap, gap + 6 * eye.pen, to_coast);
  let dry = (here.g - 0.5) * 2;
  let wood = vec3f(0.790, 0.862, 0.735);
  let grass = vec3f(0.900, 0.922, 0.795);
  let sand = vec3f(0.980, 0.915, 0.775);
  // Colours meet along ragged edges, because each was laid by itself.
  let edges = 0.30 * (fine.r - 0.5) + 0.10 * (fine.g - 0.5);
  var land = mix(grass, wood, smoothstep(-0.25, -0.29, dry + edges));
  land = mix(land, sand, smoothstep(0.27, 0.31, dry + edges));
  land = mix(land, vec3f(0.965, 0.980, 0.995), smoothstep(0.35, 0.6, here.b));
  let sea = mix(vec3f(0.830, 0.915, 0.955), vec3f(0.640, 0.805, 0.905), exp(inland / 150));
  let thick = 0.62 + 0.55 * blot.r + 0.35 * gathered;
  let wash = pow(select(sea, land, is_land), vec3f(thick * laid));

  // By night the land is a little brighter than the sea, and the great cities shine on it.
  let shine = here.a * here.a * select(0.25, 1.0, is_land);
  let by_night = sheet + select(vec3f(0.006, 0.018, 0.044), vec3f(0.034, 0.042, 0.062) * (0.6 + 0.8 * blot.r), is_land) * laid
    + vec3f(0.60, 0.40, 0.17) * shine;
  var colour = mix(by_night, sheet * wash, smoothstep(0.30, 0.62, lit));

  // Rows of shade go round the ball where the day ends, thicker and thicker toward the night. Where the ball turns away
  // they would run together, so every second row ends there, and then every second one of the rest.
  let rows = radius / (5.6 * eye.pen);
  let row = asin(clamp(place.z, -1, 1)) * rows;
  let slope = length(vec2f(eye.right.z, eye.up.z) - share * eye.toward.z / max(near, 0.05));
  let apart = radius * sqrt(max(1 - place.z * place.z, 1e-4)) / (rows * max(slope, 0.05));
  let number = u32(i32(floor(row)) + 4096);
  let own = chance(number);
  let crowded = log2(5.6 * eye.pen / apart) - f32(countTrailingZeros(number));
  let begins = select(0.40, 0.24, is_land) + 0.12 * own;
  let deep = smoothstep(begins, 0.02, high) * smoothstep(0.42, 0.62, lit) * smoothstep(0.93, 0.86, abs(place.z));
  let half_row = 0.5 * mix(0.7, 2.6, deep) * eye.pen * smoothstep(0.75 - 0.3 * own, 0.35 - 0.3 * own, crowded);
  let hatched = clamp(half_row + 0.5 - abs(fract(row) - 0.5) * apart, 0, 1) * step(0.02, deep) * step(0.02, half_row)
    * select(1.0, 0.55, is_land) * smoothstep(0.10, 0.25, near);
  colour = mix(colour, vec3f(0.17, 0.24, 0.40), hatched * 0.72);

  let cover = clamp(round + 0.5 - far, 0, 1);
  return vec4f(colour * cover, cover);
}
