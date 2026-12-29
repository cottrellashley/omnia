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
  // It looks up to 6 and a half pixels aside. On a side that leans away from the lamp, so much difference in depth is no shadow.
  let level = saturate(dot(facing, lamps.toward.xyz));
  let leans = min(sqrt(1 - level * level) / max(level, 0.05), 8.0);
  let own = nearness(by_lamp.z + max(0.004, 6.5 * lamps.pixel * leans));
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

// How rough a surface is at one pixel. Where it turns on the way to the next one, it faces many ways within this one, and
// throws the light of the lamp as widely as a rougher one would. Else a glint as small as a pixel would come and go with each
// step of the zoom.
fn rough_at(pixel: vec2i, rough: f32, facing: vec3f) -> f32 {
  let last = vec2i(picture.size) - 1;
  let aside = textureLoad(facings, min(pixel + vec2i(1, 0), last), 0).xyz - facing;
  let below = textureLoad(facings, min(pixel + vec2i(0, 1), last), 0).xyz - facing;
  let turns = min((dot(aside, aside) + dot(below, below)) / 2, MOST_TURNS);
  let a = rough * rough;
  return sqrt(sqrt(min(a * a + turns, 1)));
}

const MOST_TURNS = 0.18;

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
  let facing_and_glow = textureLoad(facings, pixel, 0);
  let facing = normalize(facing_and_glow.xyz);
  let rough = rough_at(pixel, max(wash_and_rough.a, 0.08), facing);
  let eye = normalize(vec3f(-picture.perspective * point, 1));
  let half_size = vec2i(textureDimensions(darks));
  let open = textureLoad(darks, min(pixel / 2, half_size - 1), 0).x;
  let reached = lit(place, facing, f32(which));
  let glow = facing_and_glow.w;
  var colour = thrown(wash, rough, facing, eye, reached, open);
  if (glow < 0) { colour = mix(colour, thrown_by_metal(wash, rough, facing, eye, reached, open), -glow); }
  colour += wash * max(glow, 0.0) * 3;

  // What lies far off is lost in what fills the samples[which].
  if (samples[which].sight > 0) {
    let deep = max(0.0, -toward - 0.05);
    colour = mix(far, colour, exp2(-deep / samples[which].sight));
  }
  return vec4f(colour, lens_at(toward));
}
