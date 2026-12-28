// Buildings: each face of a page is drawn as one piece of four corners. What stands on a page, where, and since when, says
// the table of the page.

@group(0) @binding(0) var<uniform> eye: Eye;
// The tables of all pages, one slot after the other, and what the faces of one building share, in the same order.
@group(0) @binding(1) var<storage, read> stays: array<Stay>;
@group(0) @binding(2) var<storage, read> solids: array<Solid>;
@group(0) @binding(3) var<storage, read> faces: array<Face>;
// The pages of the picture, and which of them has a slot.
@group(0) @binding(4) var<storage, read> pages: array<StaysPage>;
@group(0) @binding(5) var<storage, read> page_of_slot: array<u32>;

// How many faces a slot has room for.
override FACES_A_SLOT: u32;

struct Drawn {
  @builtin(position) at: vec4f,
  // Along the wall in shares of its edge, and how high over the ground, in metres.
  @location(0) on_wall: vec2f,
  @location(1) @interpolate(flat) faces: vec3f,
  @location(2) @interpolate(flat) face: u32,
  @location(3) @interpolate(flat) stay: u32,
  @location(4) @interpolate(flat) ball: u32,
  // How far it is from here to each edge of the face, in pixels.
  @location(5) @interpolate(linear) edges: vec4f,
}

@vertex
fn stand(@builtin(vertex_index) at: u32, @builtin(instance_index) face: u32) -> Drawn {
  let page = pages[page_of_slot[face / FACES_A_SLOT]];
  let row = page.first + row_of(face);
  let stay = stays[row];
  var drawn: Drawn;
  // Whoever is not there at this date, or is too small, comes to nothing.
  if !is_drawn(stay, page) { return drawn; }
  let standing = placed(stay, page);
  // The corners go round the face, and a strip of two triangles takes the last two the other way about.
  let which = select(at, 5 - at, at > 1);
  let grown = vec3f(1, 1, come_out(stay, page));
  let corner = corner_of(face, which);
  var corners: array<vec2f, 4>;
  for (var next = 0u; next < 4; next += 1) {
    let landed = in_picture(standing.foot + page.metre * (standing.axes * (corner_of(face, next) * grown)), eye);
    corners[next] = in_pixels(landed, eye.pixels);
    if next == which { drawn.at = landed; }
  }
  drawn.edges = from_edges(corners, which);
  let across = corner_of(face, 2) - corner_of(face, 0);
  let other = corner_of(face, 3) - corner_of(face, 1);
  drawn.on_wall = vec2f(mix(edge_of(face).x, edge_of(face).y, select(0.0, 1.0, which == 1 || which == 2)), corner.z);
  drawn.faces = normalize(standing.axes * cross(across, other));
  drawn.face = face;
  drawn.stay = row;
  drawn.ball = page.ball;
  return drawn;
}

@fragment
fn fill(drawn: Drawn) -> Filled {
  let stay = stays[drawn.stay];
  let dress = dress_of(stay.high, stay.own);
  let sort = sort_of(drawn.face);
  let is_wall = sort == WALL || sort == BARE_WALL;
  var colour = select(dress.roof, dress.wall, is_wall || sort == UNIT || sort == RIM);
  let place = vec2f(drawn.on_wall.x * bays_of(drawn.face), drawn.on_wall.y / max(floor_of(solids[drawn.stay]), 0.1));
  let pixel = max(fwidth(place), vec2f(0.0001));
  if sort == WALL {
    let window = stripe(place.x, 0.27, 0.73, pixel.x) * stripe(place.y, 0.26, 0.8, pixel.y);
    colour = mix(colour, vec3f(0.03, 0.036, 0.043), window);
  }
  let open = sky_over(drawn.face, drawn.on_wall.y);
  return packed(Surface(drawn.ball | ON_GROUND, vec2f(open, told_edge(drawn.edges)), drawn.faces, colour, 0, vec3f(0), 1));
}

// How much of a pixel lies on a stripe that comes again at every whole number. The pixel is so wide, round a place.
fn stripe(at: f32, begins: f32, ends: f32, pixel: f32) -> f32 {
  let left = at - pixel / 2;
  let right = at + pixel / 2;
  let wide = ends - begins;
  let last = clamp(fract(right) - begins, 0, wide);
  let first = clamp(fract(left) - begins, 0, wide);
  return saturate(((floor(right) - floor(left)) * wide + last - first) / pixel);
}
