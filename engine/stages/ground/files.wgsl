// Boats, cars, lamps and people: whoever stands or goes along a line. Each is drawn from the faces of its shape, and each
// face from two triangles.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> goers: array<Goer>;
@group(0) @binding(2) var<storage, read> models: array<vec4u>;
@group(0) @binding(3) var<uniform> moment: Moment;
// What covers the ground, as `cover.wgsl` in the kit reads it.
@group(0) @binding(4) var cover_lamps: texture_2d<f32>;
@group(0) @binding(5) var cover_between: sampler;
@group(0) @binding(6) var cover_colours: texture_2d<f32>;
// That names this one as well. Only the light of the lamps is asked for here, so nothing is bound to it.
@group(0) @binding(7) var cover_rest: texture_2d<f32>;

struct Seen {
  @builtin(position) at: vec4f,
  // How far it is from here to each edge of the face, in pixels.
  @location(0) @interpolate(linear) edges: vec4f,
  // Which way it looks. That goes evenly from corner to corner over whatever is round.
  @location(1) faces: vec3f,
  // How much light it throws back, and how much of it is glass.
  @location(2) @interpolate(flat) colour: vec4f,
  @location(3) @interpolate(flat) gives: vec3f,
  // How much of the sky it sees.
  @location(4) open: f32,
  @location(5) @interpolate(flat) thing: u32,
}

// What a face shows, by its place in the list of `models.ts` in the kit.
const OWN = 0u;
const GLASS = 2u;
const WHITE_LAMP = 3u;
const RED_LAMP = 4u;

@vertex
fn show(@builtin(vertex_index) at: u32, @builtin(instance_index) which: u32) -> Seen {
  var seen: Seen;
  let sort = sort_of_corner(at);
  let place = at & 0xffff;
  let goer = goer_of(sort, which);
  let kind = kind_of(goer, sort);
  if place / 6 >= kind.many { return seen; }
  let face = kind.first + ROWS_A_FACE * (place / 6);
  let corner = corner_of_face(place);
  var landed: array<vec2f, 4>;
  for (var one = 0u; one < 4; one += 1) {
    let own = corner_of_goer(goer, kind, face, one);
    let lands = in_picture(part_of(goer, own), eye);
    landed[one] = in_pixels(lands, eye.pixels);
    if one == corner {
      seen.at = lands;
      seen.open = mix(0.55, 1, saturate(own.z / size_of_sort(sort).z * 1.6));
    }
  }
  seen.edges = from_edges(landed, corner);
  let way = way_in(face, corner);
  seen.faces = normalize(way.x * goer.right + way.y * goer.ahead + way.z * goer.up);
  seen.thing = ball_of(goer) | ON_GROUND | select(0, ROUGH, is_plain(face));
  let told = models[face + 1].z;
  let shown = told >> 24;
  seen.colour = vec4f(select(colour_in(told), kind.paint, shown == OWN), 0);
  if shown == GLASS { seen.colour = vec4f(0.014, 0.017, 0.02, 1); }
  if shown == WHITE_LAMP {
    seen.colour = vec4f(0.62, 0.62, 0.58, 0);
    seen.gives = vec3f(5, 4.4, 3.4);
  }
  if shown == RED_LAMP {
    seen.colour = vec4f(0.2, 0.012, 0.01, 0);
    seen.gives = vec3f(2.6, 0.12, 0.05);
  }
  if eye.lit > 0 {
    // The lamps of a street hang over it, so what faces up has the most of their light.
    let up = saturate(dot(seen.faces, normalize(goer.up)));
    seen.gives += in_lamplight(seen.colour.rgb, lamplight_at(goer.on_level, eye) * mix(0.45, 1, up));
  }
  return seen;
}

@fragment
fn fill(seen: Seen) -> Filled {
  let spot = vec2f(sky_and_lamp(seen.open, 1), told_edge(seen.edges, false));
  return packed(Surface(seen.thing, spot, normalize(seen.faces), seen.colour.rgb, seen.colour.a, seen.gives, 1));
}
