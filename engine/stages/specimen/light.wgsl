// Light falls on what has been drawn. One lamp stands to the left, above and before it. A soft light comes from all
// round, in the colours of what fills the samples[which]. What lies far off is lost in that.

@group(0) @binding(0) var<uniform> picture: Picture;
@group(0) @binding(1) var<uniform> lamps: Picture;
@group(1) @binding(0) var<uniform> samples: array<Sample, 2>;
@group(2) @binding(0) var washes: texture_2d<f32>;
@group(2) @binding(1) var facings: texture_2d<f32>;
@group(2) @binding(2) var depths: texture_depth_2d;
@group(2) @binding(3) var darks: texture_2d<f32>;
@group(2) @binding(4) var shades: texture_depth_2d;
@group(2) @binding(5) var nearest: texture_2d<u32>;

struct Lit {
  @location(0) light: vec4f,
  // How far the lens spreads what is seen here.
  @location(1) lens: vec4f,
}

// The same, laid over what is there already by how much of the inner sample shows. The dots of the outer one go with it.
struct LitOver {
  @location(0) light: vec4f,
  @location(1) lens: vec4f,
  @location(2) glows: vec4f,
}

// How much of the lamp reaches a place. The edge of a shadow is soft.
fn lit(place: vec3f, facing: vec3f, layer: f32) -> f32 {
  let moved = place + facing * 0.006;
  let by_lamp = vec3f(dot(lamps.right.xyz, moved), dot(lamps.up.xyz, moved), dot(lamps.toward.xyz, moved));
  if (any(abs(by_lamp.xy) > lamps.half * 0.98)) { return 1; }
  let own = nearness(by_lamp.z + 0.004);
  let at = (by_lamp.xy / lamps.half * vec2f(0.5, -0.5) + 0.5) * lamps.size;
  var open = 0.0;
  for (var nth = 0; nth < 12; nth += 1) {
    let angle = 2.399963 * f32(nth);
    let away = 0.8 + 0.95 * f32(nth) * 0.5;
    let there = clamp(at + vec2f(cos(angle), sin(angle)) * away, vec2f(0), lamps.size - 1);
    let nearest = textureLoad(shades, vec2i(there) + vec2i(i32(layer * lamps.size.x), 0), 0);
    open += select(0.0, 1.0, nearest <= own);
  }
  return open / 12;
}

@fragment
fn light(@builtin(position) corner: vec4f) -> Lit {
  let point = point_at(corner.xy);
  let own = lit_at(vec2i(corner.xy), point);
  return Lit(vec4f(own.rgb, 1), vec4f(own.a, 0, 0, 1));
}

@fragment
fn light_over(@builtin(position) corner: vec4f) -> LitOver {
  let pixel = vec2i(corner.xy);
  let point = point_at(corner.xy);
  let opened = opened_at(point, textureLoad(depths, pixel, 0) > 0);
  if (opened <= 0) { discard; }
  let own = lit_at(pixel, point);
  return LitOver(vec4f(own.rgb * opened, opened), vec4f(own.a * opened, 0, 0, opened), vec4f(0, 0, 0, opened));
}

fn point_at(corner: vec2f) -> vec2f {
  return (corner - picture.size / 2) * vec2f(1, -1) * picture.pixel;
}

// The light that comes from one pixel, and how far the lens spreads it.
fn lit_at(pixel: vec2i, point: vec2f) -> vec4f {
  let far = behind(point);
  let depth = textureLoad(depths, pixel, 0);
  if (depth <= 0) { return vec4f(far, -LENS); }
  which = textureLoad(nearest, pixel, 0).x >> 31;

  let toward = toward_of(depth);
  let place = vec3f(point * (1 - picture.perspective * toward), toward);
  let wash_and_rough = textureLoad(washes, pixel, 0);
  let wash = wash_and_rough.rgb * wash_and_rough.rgb;
  let rough = max(wash_and_rough.a, 0.08);
  let facing_and_glow = textureLoad(facings, pixel, 0);
  let facing = normalize(facing_and_glow.xyz);
  let eye = normalize(vec3f(-picture.perspective * point, 1));
  let lamp = picture.lamp.xyz;

  let half_size = vec2i(textureDimensions(darks));
  let open = textureLoad(darks, min(pixel / 2, half_size - 1), 0).x;
  let reached = lit(place, facing, f32(which));

  // Soft matter lets light through, so its shade begins later, and glows a little in its own colour.
  let straight = dot(facing, lamp);
  let falls = saturate((straight + 0.18) / 1.18);
  let diffuse = LAMP * falls * falls * mix(0.10, 1.0, reached) / PI * 1.35;
  let all_round = mix(samples[which].dark, samples[which].light, 0.5 + 0.5 * dot(facing, normalize(lamp + vec3f(0, 0.6, -0.2)))) * 1.15 + 0.055;
  // Light that has been thrown to and fro in a narrow place takes on the colour of its walls.
  let shut = pow(vec3f(open), 1.25 - 0.75 * wash);
  var colour = wash * (diffuse * mix(0.55, 1.0, open) + all_round * shut);

  // What shines: the lamp and the sky, as a surface of this roughness throws them back.
  let halfway = normalize(lamp + eye);
  let nh = saturate(dot(facing, halfway));
  let nv = max(dot(facing, eye), 0.02);
  let nl = saturate(straight);
  let a = rough * rough;
  let spread = nh * nh * (a * a - 1) + 1;
  let peak = a * a / (PI * spread * spread);
  let hides = 0.5 / mix(2 * nl * nv, nl + nv, a);
  let shines = 0.04 + 0.96 * pow(1 - saturate(dot(eye, halfway)), 5.0);
  colour += LAMP * peak * hides * shines * nl * reached * 1.2;
  let edge = 0.04 + (1 - 0.6 * rough) * 0.96 * pow(1 - nv, 5.0);
  colour += from_way(reflect(-eye, facing), rough) * edge * mix(0.35, 1.0, open);

  colour += wash * facing_and_glow.w * 3;

  // What lies far off is lost in what fills the samples[which].
  if (samples[which].sight > 0) {
    let deep = max(0.0, -toward - 0.05);
    colour = mix(far, colour, exp2(-deep / samples[which].sight));
  }
  return vec4f(colour, lens_at(toward));
}
