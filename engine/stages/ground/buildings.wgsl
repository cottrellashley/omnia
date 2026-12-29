// Buildings and bridges: each face of a page is drawn as one piece of four corners. What stands on a page, where, and since
// when, says the table of the page.

@group(0) @binding(0) var<uniform> eye: Eye;
// The tables of all pages, one slot after the other, and what the faces of one building share, in the same order. Then
// the faces of all pages that stand on one shelf.
@group(0) @binding(1) var<storage, read> stays: array<Stay>;
@group(0) @binding(2) var<storage, read> solids: array<Solid>;
@group(0) @binding(3) var<storage, read> faces: array<Face>;
// The pages of the picture, and which of them stands on each piece of that shelf.
@group(0) @binding(4) var<storage, read> pages: array<StaysPage>;
@group(0) @binding(5) var<storage, read> page_of_piece: array<u32>;

// How many faces a piece of a shelf has room for.
override FACES_A_PIECE: u32;
// Whether somebody is so close that the walls show what stands out of them. There is a pipeline for each of the two, so
// a city seen from further off pays nothing for it.
override CLOSE: bool;
// How many lines of the pen go into the short side of the picture.
override PENS: f32;

// What patterns are made of. Only `brick` is read here.
@group(0) @binding(6) var round_again: sampler;
@group(0) @binding(7) var brick: texture_3d<f32>;
// Where the brightest lamp stands.
@group(0) @binding(8) var<uniform> shade: Shade;
// What covers the ground, as `cover.wgsl` in the kit reads it.
@group(0) @binding(9) var cover_colours: texture_2d<f32>;
@group(0) @binding(10) var cover_rest: texture_2d<f32>;
@group(0) @binding(11) var cover_between: sampler;
// The noise names these two as well. Nothing here reads them, so nothing is bound to them.
@group(0) @binding(12) var ranges: texture_3d<f32>;
@group(0) @binding(13) var cells: texture_3d<f32>;

struct Drawn {
  @builtin(position) at: vec4f,
  // Where a spot of the face lies, from the place of its building: to the east, to the north and up, in metres. Of a wall,
  // the last number says how far along its edge that is, as a share of the edge.
  @location(0) spot: vec4f,
  // Which way the face looks, as the eye sees it, and in the axes of the building.
  @location(1) @interpolate(flat) faces: vec3f,
  @location(2) @interpolate(flat) turned: vec3f,
  // How long the edge is that a wall stands on, in metres. Then how far along the wall, and how far up, the eye sees what
  // lies a metre behind it. Of a rod, the first number is its paint, and the second how long it is.
  @location(3) @interpolate(flat) edge: vec3f,
  // The face, the row of its building, and the ball that it stands on.
  @location(4) @interpolate(flat) of_whom: vec3u,
  // How far it is from here to each edge of the face, in pixels.
  @location(5) @interpolate(linear) edges: vec4f,
  // Of a wall: the spot that the middle of the picture shows, along its edge and up it, and how large a pixel is, all in
  // metres. Then how far the spot moves along and up for a pixel to the right, and for one down.
  @location(6) @interpolate(flat) middle: vec3f,
  @location(7) @interpolate(flat) moves: vec4f,
  // The way to the lamp: along the wall, up it, and out of it.
  @location(8) @interpolate(flat) lamp: vec3f,
  // The place on the ground right under this one, as the cover is drawn: as if all ground lay as high as the middle of the
  // picture. Then how far the ground has risen out of the picture from above.
  @location(9) under: vec4f,
}

@vertex
fn stand(@builtin(vertex_index) at: u32, @builtin(instance_index) face: u32) -> Drawn {
  let page = pages[page_of_piece[face / FACES_A_PIECE]];
  let row = page.first + row_of(face);
  let stay = stays[row];
  var drawn: Drawn;
  // Whoever is not there at this date, or is too small, comes to nothing.
  if !is_drawn(stay, page) { return drawn; }
  let standing = placed(stay, page);
  // The corners go round the face, and a strip of two triangles takes the last two the other way about.
  let which = select(at, 5 - at, at > 1);
  if sort_of(face) == ROD { return drawn_rod(face, which, row, page, standing); }
  let grown = vec3f(1, 1, come_out(stay, page));
  let corner = corner_of(face, which);
  var corners: array<vec2f, 4>;
  for (var next = 0u; next < 4; next += 1) {
    let landed = in_picture(standing.foot + page.metre * (standing.axes * (corner_of(face, next) * grown)), eye);
    corners[next] = in_pixels(landed, eye.pixels);
    if next == which { drawn.at = landed; }
  }
  drawn.edges = from_edges(corners, which);
  let foot = standing.foot + page.metre * (standing.axes * vec3f(corner.xy, 0));
  drawn.under = vec4f(foot - standing.axes[2] * over_flat(foot, page), page.risen);

  let part = edge_of(face);
  drawn.spot = vec4f(corner, mix(part.x, part.y, select(0.0, 1.0, which == 1 || which == 2)));
  let first = corner_of(face, 0);
  let next = corner_of(face, 1);
  drawn.turned = normalize(cross(corner_of(face, 2) - first, corner_of(face, 3) - next));
  // A roof that has not come out all the way lies flatter. A wall stands upright all the same.
  let lies = vec3f(drawn.turned.xy * grown.z, drawn.turned.z);
  drawn.faces = standing.axes * select(drawn.turned, normalize(lies), drawn.turned.z > 0.01);
  // Whoever stands outside a wall and looks at it has this on the right.
  let right = cross(standing.axes[2], drawn.faces);
  let behind = vec2f(right.z, standing.axes[2].z) / max(drawn.faces.z, 0.2);
  drawn.edge = vec3f(distance(first, next) / max(part.y - part.x, 0.004), behind);
  drawn.of_whom = vec3u(face, row, page.ball);
  if !CLOSE { return drawn; }

  // Between two pixels a chip loses the last digits of a place on a large wall. So each pixel counts its own place, from
  // the spot that lies in the middle of the picture. Close to the ground the view is parallel, so that runs evenly.
  let up = standing.axes[2];
  let faces = drawn.faces;
  let steep = max(faces.z, 0.02);
  let corner_at = standing.foot + page.metre * (standing.axes * first);
  let from_corner = vec3f(0, 0, dot(faces, corner_at) / steep) - corner_at;
  let pixel = 2 * eye.reach.y / eye.pixels.y / page.metre;
  let begins = vec2f(part.x * drawn.edge.x, first.z);
  drawn.middle = vec3f(begins + vec2f(dot(from_corner, right), dot(from_corner, up)) / page.metre, pixel);
  let to_the_right = pixel * vec3f(1, 0, -faces.x / steep);
  let down = pixel * vec3f(0, -1, faces.y / steep);
  drawn.moves = vec4f(dot(to_the_right, right), dot(to_the_right, up), dot(down, right), dot(down, up));
  drawn.lamp = vec3f(dot(shade.toward, right), dot(shade.toward, up), dot(shade.toward, faces));
  return drawn;
}

// Half of the least width that a rod has in the picture, in pixels. With less it would come apart into dots.
const HALF_A_LINE = 0.55;

// A corner of a rod, which lies between two ends and always shows the eye its full width. Leftward round it, the first
// corner lies to the right of its beginning, and the second to the right of its end.
fn drawn_rod(face: u32, which: u32, row: u32, page: StaysPage, standing: Placed) -> Drawn {
  var drawn: Drawn;
  let rod = rod_of(face);
  let grows = saturate(rod.counts * page.metre / page.comes_out - 1);
  if grows == 0 { return drawn; }
  let grown = vec3f(1, 1, come_out(stays[row], page));
  let begins = corner_of(face, 0) * grown;
  let ends = mix(begins, corner_of(face, 1) * grown, grows);
  let near_end = standing.foot + page.metre * (standing.axes * begins);
  let far_end = standing.foot + page.metre * (standing.axes * ends);
  // The way from the one to the other, as the picture shows it.
  let goes = far_end.xy * (1 - eye.perspective * near_end.z) - near_end.xy * (1 - eye.perspective * far_end.z);
  let far = length(goes);
  if far == 0 { return drawn; }
  let right = vec2f(goes.y, -goes.x) / far;
  var corners: array<vec2f, 4>;
  for (var next = 0u; next < 4; next += 1) {
    let end = select(near_end, far_end, next == 1 || next == 2);
    let half = max(rod.half * page.metre, HALF_A_LINE * pixel_at(end.z, eye));
    // Its front lies nearer to the eye than its middle does, by half of how thick it is.
    let landed = in_picture(end + half * vec3f(select(right, -right, next > 1), 1), eye);
    corners[next] = in_pixels(landed, eye.pixels);
    if next == which { drawn.at = landed; }
  }
  drawn.edges = from_edges(corners, which);
  // One rod goes on where another ends, so there is no edge to be seen.
  drawn.edges = vec4f(drawn.edges.x, 1000, drawn.edges.z, 1000);
  let is_end = which == 1 || which == 2;
  let spot = select(begins, ends, is_end);
  drawn.spot = vec4f(spot, select(0.0, 1.0, is_end));
  let foot = standing.foot + page.metre * (standing.axes * vec3f(spot.xy, 0));
  drawn.under = vec4f(foot - standing.axes[2] * over_flat(foot, page), page.risen);
  // Light falls on its upper side, as far as the eye sees that.
  drawn.turned = vec3f(0, 0, 1);
  drawn.faces = normalize(standing.axes[2] + vec3f(0, 0, 1));
  drawn.edge = vec3f(f32(rod.paint), distance(begins, ends), 0);
  drawn.of_whom = vec3u(face, row, page.ball);
  return drawn;
}

@fragment
fn fill(drawn: Drawn) -> Filled {
  // How far a spot moves from one pixel to the next.
  let across = dpdx(drawn.spot.xyz);
  let down = dpdy(drawn.spot.xyz);
  let face = drawn.of_whom.x;
  let stay = stays[drawn.of_whom.y];
  let solid = solids[drawn.of_whom.y];
  let sort = sort_of(face);
  let dress = dress_of(stay.high, stay.own);
  var painted: Painted;
  if sort == WALL || sort == BARE_WALL {
    painted = wall_there(drawn, solid, dress, mat2x3f(across, down));
  } else {
    painted = roof_there(drawn, solid, dress, mat2x3f(across, down));
  }
  var open = sky_over(face, drawn.spot.z) * painted.open;
  var faces = drawn.faces;
  // On the way in it comes up with its ground. So it begins as what lies there already, and turns into what it is.
  let risen = drawn.under.w;
  if !CLOSE && risen < 1 {
    let ground = cover_at(drawn.under.xyz, eye);
    let root = mix(sqrt(ground.colour), sqrt(painted.colour), risen);
    let lamp = mix(1, painted.lamp, risen);
    painted = Painted(root * root, risen * painted.glass, risen * painted.gives, 1, lamp);
    open = mix(1, open, risen);
    if sort != WALL && sort != BARE_WALL { faces = leaning(faces, (1 - risen) * ground.leans); }
  }
  // The rim of a roof is narrow. What counts of it is the edge on its outer side, and that at its foot on the inner one.
  let spot = vec2f(sky_and_lamp(open, painted.lamp), told_edge(drawn.edges, sort == RIM));
  return packed(Surface(drawn.of_whom.z | ON_GROUND, spot, faces, painted.colour, painted.glass, painted.gives, 1));
}

fn wall_there(drawn: Drawn, solid: Solid, dress: Dress, moves: mat2x3f) -> Painted {
  let face = drawn.of_whom.x;
  let right = vec3f(-drawn.turned.y, drawn.turned.x, 0);
  var on: OnWall;
  on.at = vec2f(drawn.spot.w * drawn.edge.x, drawn.spot.z);
  on.pixel = max(vec2f(length(right * moves), length(vec3f(0, 0, 1) * moves)), vec2f(0.0001));
  if CLOSE {
    let off = drawn.at.xy - eye.pixels / 2;
    on.at = drawn.middle.xy + off.x * drawn.moves.xy + off.y * drawn.moves.zw;
    on.pixel = vec2f(length(drawn.moves.xz), length(drawn.moves.yw));
  }
  on.lamp = drawn.lamp;
  on.pen = drawn.middle.z * clamp(min(eye.pixels.x, eye.pixels.y) / PENS, 1, 3.4);
  on.inked = eye.inked;
  on.edge = drawn.edge.x;
  on.behind = drawn.edge.yz;
  on.area = area_of(solid);
  on.colour = dress.wall;
  on.seed = seed_of(solid);
  on.side = side_of(face);
  on.own = strewn(vec3i(on.seed, 1, 1));
  on.walls = vec2f(walls_begin(solid), walls_end(solid));
  if sort_of(face) == BARE_WALL { return bare_wall(on); }
  return wall_with_floors(on, dress.walls, floor_of(solid), bays_of(face));
}

fn roof_there(drawn: Drawn, solid: Solid, dress: Dress, moves: mat2x3f) -> Painted {
  let sort = sort_of(drawn.of_whom.x);
  let faces = drawn.turned;
  let slant = length(faces.xy);
  // On what is level the longest side of the building says how the roof lies, and on what slopes its own foot does.
  let way = way_along(solid);
  let is_level = slant < 0.05;
  let along = select(vec3f(-faces.y, faces.x, 0) / max(slant, 0.05), vec3f(way, 0), is_level);
  let up = select(cross(faces, along), vec3f(-way.y, way.x, 0), is_level);
  var on: OnRoof;
  on.at = vec2f(dot(drawn.spot.xyz, along), dot(drawn.spot.xyz, up));
  on.pixel = max(vec2f(length(along * moves), length(up * moves)), vec2f(0.0001));
  on.colour = dress.roof;
  on.walls = dress.wall;
  on.seed = seed_of(solid);
  on.own = strewn(vec3i(on.seed, 1, 1));
  let is_lid = faces.z > 0.3;
  if sort == BEAM { return beam_of(on); }
  if sort == ROD {
    let pixel = length(vec2f(length(moves[0]), length(moves[1])));
    return rod_painted(on, u32(drawn.edge.x), (drawn.spot.w - 0.5) * drawn.edge.y, pixel);
  }
  // Only the deck of a bridge says where along it a face begins and ends.
  let is_on_bridge = edge_of(drawn.of_whom.x).y > 0;
  if is_on_bridge && sort == RIM { return path_on_deck(on); }
  if is_on_bridge {
    let to_left = drawn.edges.x / max(drawn.edges.x + drawn.edges.z, 0.001) - 0.5;
    let at = vec2f(drawn.spot.w * drawn.edge.x, to_left * width_of_deck(solid));
    return road_on_deck(on, at, drawn.edge.x, width_of_deck(solid));
  }
  if sort == RIM { return rim_of(on); }
  if sort == UNIT { return unit_of(on, is_lid); }
  // The legs of a tank are far thinner than any of its sides.
  if sort == TANK { return tank_of(on, is_lid, drawn.edge.x < 0.4); }
  return roof_of(dress.roofing, on);
}
