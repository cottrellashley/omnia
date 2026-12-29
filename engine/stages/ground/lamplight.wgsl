// The light that lamps throw on the ground by night: a round pool under each lamp of a street, and a beam ahead of whoever
// drives. It is laid flat on the picture that says how much lamplight falls where. So all that asks there has it.

@group(0) @binding(0) var<uniform> eye: Eye;
// The rest is bound as in files.wgsl.
@group(0) @binding(1) var<storage, read> goers: array<Goer>;
@group(0) @binding(2) var<storage, read> models: array<vec4u>;
@group(0) @binding(3) var<uniform> moment: Moment;

struct Thrown {
  @builtin(position) at: vec4f,
  // From the spot right under the lamp to the right and ahead, in metres.
  @location(0) place: vec2f,
  // How high the lamp hangs, how far its beam reaches, or 0 where it has none, and how far its owner has come out.
  @location(1) @interpolate(flat) by: vec3f,
}

@vertex
fn throw_light(@builtin(vertex_index) at: u32, @builtin(instance_index) which: u32) -> Thrown {
  var thrown: Thrown;
  let sort = sort_of_corner(at);
  let goer = goer_of(sort, which);
  let lamp = light_of_sort(sort);
  let is_beam = lamp.w > 0;
  // Whoever has parked has turned its lamps off.
  if is_beam && goer.speed == 0 { return thrown; }
  let corner = corner_of_face(at & 0xffff);
  let to_right = select(-1.0, 1.0, corner == 1 || corner == 2);
  let is_ahead = corner > 1;
  let pool = vec2f(to_right, select(-1.0, 1.0, is_ahead)) * POOL_REACHES * lamp.z * vec2f(1, LONG_POOL);
  let beam = vec2f(to_right * 2.2 * wide_beam(lamp.w), select(0.0, lamp.w, is_ahead));
  thrown.place = select(pool, beam, is_beam);
  // Its owner grows as it comes out of the ground. The light has its whole size all the while, and only gets stronger.
  thrown.by = vec3f(lamp.zw, goer.much);
  let from_middle = lamp.xy + thrown.place / goer.much;
  let lands = in_picture(goer.on_level + from_middle.x * goer.right + from_middle.y * goer.ahead, eye);
  thrown.at = vec4f(lands.xy / COVER_REACHES, 0.5 * lands.w, lands.w);
  return thrown;
}

// How bright the middle of a beam is, against 1 for all the light that lamps can throw on a street.
const BEAM = 0.6;

// How far a beam has spread to each side, so many metres ahead.
fn wide_beam(ahead: f32) -> f32 {
  return 0.85 + 0.17 * ahead;
}

@fragment
fn lie(thrown: Thrown) -> @location(0) vec4f {
  let place = thrown.place;
  let reach = thrown.by.y;
  if reach == 0 { return vec4f(pool_under(thrown.by.x, place) * thrown.by.z, 0, 0, 0); }
  let aside = place.x / wide_beam(place.y);
  let along = smoothstep(0, 3.5, place.y) * (1 - smoothstep(0.25 * reach, reach, place.y));
  return vec4f(BEAM * exp(-aside * aside) * along * thrown.by.z, 0, 0, 0);
}
