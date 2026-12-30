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
// What stands on roofs comes out where something of this size does, in metres.
override SIZE_ON_ROOFS: f32;
// Whether somebody is so close that the walls show what stands out of them. There is a pipeline for each of the two, so
// a city seen from further off pays nothing for it.
override CLOSE: bool;
// How many lines of the pen go into the short side of the picture.
override PENS: f32;

// What patterns are made of.
@group(0) @binding(6) var round_again: sampler;
@group(0) @binding(7) var brick: texture_3d<f32>;
// Where the brightest lamp stands.
@group(0) @binding(8) var<uniform> shade: Shade;
// What covers the ground, as `cover.wgsl` in the kit reads it.
@group(0) @binding(9) var cover_colours: texture_2d<f32>;
@group(0) @binding(10) var cover_rest: texture_2d<f32>;
@group(0) @binding(11) var cover_between: sampler;
@group(0) @binding(12) var cover_lamps: texture_2d<f32>;
@group(0) @binding(13) var cover_tone: texture_2d<f32>;
// The noise names this as well. Nothing here reads it, so nothing is bound to it.
@group(0) @binding(13) var ranges: texture_3d<f32>;
// What the stones of a flat roof are made of.
@group(0) @binding(14) var cells: texture_3d<f32>;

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
  // picture. Then how much the building looks like itself, and no longer like that ground.
  @location(9) under: vec4f,
  // The same for a place on the street, a few metres before the foot of a wall. Then how far something that stands on a roof
  // has come out.
  @location(10) before: vec4f,
}

@vertex
fn stand(@builtin(vertex_index) at: u32, @builtin(instance_index) face: u32) -> Drawn {
  let page = pages[page_of_piece[face / FACES_A_PIECE]];
  let row = page.first + row_of(face);
  let stay = stays[row];
  var drawn: Drawn;
  // Whoever is not there at this date, or is too small, comes to nothing.
  if !is_drawn(stay, page) { return drawn; }
  let built = built_by(stay.own, age_of(stay, page), stay.lasts);
  if built == 0 { return drawn; }
  let standing = placed(stay, page);
  let site = building_site(stay, page, standing);
  if site == 0 { return drawn; }
  // The corners go round the face, and a strip of two triangles takes the last two the other way about.
  let which = select(at, 5 - at, at > 1);
  let out = site * come_out(stay, page);
  if sort_of(face) == ROD { return drawn_rod(face, which, row, page, standing); }
  let out_of_roof = come_out_by_size(SIZE_ON_ROOFS, page);
  let corner = grown_from_ground(corner_come_out(face, which, out_of_roof), built);
  var corners: array<vec2f, 4>;
  for (var next = 0u; next < 4; next += 1) {
    let grown = grown_from_ground(corner_come_out(face, next, out_of_roof), built * out);
    let landed = in_picture(standing.foot + page.metre * (standing.axes * grown), eye);
    corners[next] = in_pixels(landed, eye.pixels);
    if next == which { drawn.at = landed; }
  }
  drawn.edges = from_edges(corners, which);
  let foot = standing.foot + page.metre * (standing.axes * vec3f(corner.xy, 0));
  drawn.under = vec4f(foot - standing.axes[2] * over_flat(foot, page), site * like_itself(stay, page));

  let part = edge_of(face);
  let sort = sort_of(face);
  drawn.spot = vec4f(corner, mix(part.x, part.y, select(0.0, 1.0, which == 1 || which == 2)));
  // Count metres on the part already built. This keeps windows their own size even in the closest picture.
  let first = grown_from_ground(corner_of(face, 0), built);
  let next = grown_from_ground(corner_of(face, 1), built);
  let third = grown_from_ground(corner_of(face, 2), built);
  let last = grown_from_ground(corner_of(face, 3), built);
  drawn.turned = normalize(cross(third - first, last - next));
  // A roof that has not come out all the way lies flatter. A wall stands upright all the same.
  let lies = vec3f(drawn.turned.xy * out, drawn.turned.z);
  drawn.faces = standing.axes * select(drawn.turned, normalize(lies), drawn.turned.z > 0.01);
  // The axes of the pattern on it. Whoever stands outside a wall and looks at it has the first on the right.
  let is_wall = sort == WALL || sort == BARE_WALL;
  var right = cross(standing.axes[2], drawn.faces);
  var up = standing.axes[2];
  if !is_wall {
    let axes = standing.axes * axes_on_roof(drawn.turned, solids[row]);
    right = axes[0];
    up = axes[1];
  }
  let whole = distance(first, next) / select(1, max(part.y - part.x, 0.004), is_wall);
  drawn.edge = vec3f(whole, vec2f(right.z, up.z) / max(drawn.faces.z, 0.2));
  drawn.before = vec4f(drawn.under.xyz + BEFORE_A_WALL * page.metre * drawn.faces, out_of_roof);
  drawn.of_whom = vec3u(face, row, page.ball | select(0u, STANDS_IN, page.stands_for > 0));
  drawn.lamp = vec3f(dot(shade.toward, right), dot(shade.toward, up), dot(shade.toward, drawn.faces));
  let pixel = 2 * eye.reach.y / eye.pixels.y / page.metre;
  drawn.middle.z = pixel;
  if !CLOSE { return drawn; }

  // Between two pixels a chip loses the last digits of a place on a large wall. So each pixel counts its own place, from
  // the spot that lies in the middle of the picture. Close to the ground the view is parallel, so that runs evenly.
  let faces = drawn.faces;
  let steep = max(faces.z, 0.02);
  let corner_at = standing.foot + page.metre * (standing.axes * first);
  let from_corner = vec3f(0, 0, dot(faces, corner_at) / steep) - corner_at;
  var begins = vec2f(part.x * drawn.edge.x, first.z);
  if !is_wall { begins = first * axes_on_roof(drawn.turned, solids[row]); }
  drawn.middle = vec3f(begins + vec2f(dot(from_corner, right), dot(from_corner, up)) / page.metre, pixel);
  let to_the_right = pixel * vec3f(1, 0, -faces.x / steep);
  let down = pixel * vec3f(0, -1, faces.y / steep);
  drawn.moves = vec4f(dot(to_the_right, right), dot(to_the_right, up), dot(down, right), dot(down, up));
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
  let stay = stays[row];
  let out = come_out(stay, page);
  let begins = grown_from_ground(corner_of(face, 0), out);
  let ends = mix(begins, grown_from_ground(corner_of(face, 1), out), grows);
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
  drawn.under = vec4f(foot - standing.axes[2] * over_flat(foot, page), like_itself(stay, page));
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
  if !CLOSE && (drawn.of_whom.z & STANDS_IN) != 0 && houses_show(drawn.middle.z, row_deep(solid)) {
    painted = block_there(drawn, solid, dress, mat2x3f(across, down));
  } else if sort == WALL || sort == BARE_WALL {
    painted = wall_there(drawn, solid, dress, mat2x3f(across, down));
  } else {
    painted = roof_there(drawn, solid, dress, mat2x3f(across, down));
  }
  var open = sky_over(face, drawn.spot.z) * painted.open;
  var faces = drawn.faces;
  // On the way in it comes up with its ground, and one that comes late rises by itself. So it begins as what lies there
  // already, and turns into what it is.
  let risen = drawn.under.w;
  if risen < 1 {
    let ground = cover_at(drawn.under.xyz, eye);
    let colour = toned(ground, eye);
    // Where nothing covers the ground, it keeps its own colour.
    let under = mix(sqrt(painted.colour), sqrt(colour), ground.much);
    let root = mix(under, sqrt(painted.colour), risen);
    let lamp = mix(1, painted.lamp, risen);
    painted = Painted(root * root, risen * painted.glass, risen * painted.gives, 1, lamp);
    open = mix(1, open, risen);
    if sort != WALL && sort != BARE_WALL { faces = leaning(faces, (1 - risen) * ground.leans); }
    // By night the lamps of the streets light that ground, and so they do what still looks like it.
    if eye.lit > 0 {
      let lamps = lamplight_at(drawn.under.xyz, eye);
      painted.gives += in_lamplight(colour, (1 - risen) * ground.much * lamps);
    }
  }
  if eye.lit > 0 && (sort == WALL || sort == BARE_WALL) {
    let falls = exp(-pow(max(drawn.spot.z, 0) / LIGHTS_A_WALL, 2));
    let much = risen * falls * (1 - painted.glass) * lamplight_at(drawn.before.xyz, eye);
    painted.gives += in_lamplight(painted.colour, much);
  }
  // The rim of a roof is narrow. What counts of it is the edge on its outer side, and that at its foot on the inner one.
  let spot = vec2f(sky_and_lamp(open, painted.lamp), told_edge(drawn.edges, sort == RIM));
  let ball = drawn.of_whom.z & (STANDS_IN - 1);
  return packed(Surface(ball | ON_GROUND, spot, faces, painted.colour, painted.glass, painted.gives, 1));
}

// The number of a ball has this besides where the building stands in for others. Those are drawn on it.
const STANDS_IN = 0x8000u;

// A lamp of a street hangs a few metres before the walls, and throws its light down. So a wall has as much of it at its foot
// as the ground that lies so far before it, and little is left above the lamp.
const BEFORE_A_WALL = 4.0;
const LIGHTS_A_WALL = 8.5;

fn wall_there(drawn: Drawn, solid: Solid, dress: Dress, moves: mat2x3f) -> Painted {
  let face = drawn.of_whom.x;
  let on = on_wall(drawn, solid, dress, moves);
  if sort_of(face) == BARE_WALL { return bare_wall(on); }
  return wall_with_floors(on, dress.walls, floor_of(solid), bays_of(face));
}

fn on_wall(drawn: Drawn, solid: Solid, dress: Dress, moves: mat2x3f) -> OnWall {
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
  on.pen = pen_there(drawn);
  on.inked = eye.inked;
  on.edge = drawn.edge.x;
  on.behind = drawn.edge.yz;
  on.area = area_of(solid);
  on.colour = dress.wall;
  on.seed = seed_of(solid);
  on.side = side_of(drawn.of_whom.x);
  on.own = strewn(vec3i(on.seed, 1, 1));
  on.walls = vec2f(walls_begin(solid), walls_end(solid));
  return on;
}

// How wide a line of the pen is there, in metres. Only somebody who is close sees the lines that are painted on a building.
fn pen_there(drawn: Drawn) -> f32 {
  if !CLOSE { return 0; }
  return drawn.middle.z * clamp(min(eye.pixels.x, eye.pixels.y) / PENS, 1, 3.4);
}

// A spot of a solid that stands in for the houses of a block. They stand along its longest side, and across it.
fn block_there(drawn: Drawn, solid: Solid, dress: Dress, moves: mat2x3f) -> Painted {
  let way = way_along(solid);
  let axes = mat2x2f(way, vec2f(-way.y, way.x));
  let runs = transpose(mat2x2f(moves[0].xy * axes, moves[1].xy * axes));
  let middle = vec2f(0, middle_of_rows(solid));
  var rows: Rows;
  rows.seed = seed_of(solid);
  rows.high = walls_end(solid);
  rows.pixel = length(moves[0]);
  rows.deep = row_deep(solid);
  rows.is_odd = rows_are_odd(solid);
  rows.slopes = roofs_slope(solid);
  let pixels = min(eye.pixels.x, eye.pixels.y);
  rows.pen = clamp(pixels / PENS, 1, 3.4);
  rows.inked = eye.inked * ink_of_things(drawn.middle.z * pixels);
  let sort = sort_of(drawn.of_whom.x);
  if sort == WALL || sort == BARE_WALL {
    let inside = (drawn.spot.xy - INSIDE * drawn.turned.xy) * axes - middle;
    return walls_of_block(on_wall(drawn, solid, dress, moves), inside, rows, runs);
  }
  var on = on_roof(drawn, solid, dress, moves);
  on.at -= middle;
  return roofs_of_block(on, rows, runs);
}
// A wall belongs to the house that stands so many metres behind it.
const INSIDE = 1.0;

// The axes of the pattern on a roof, in those of its building: along it, and up on it. On what is level the longest side of
// the building says how it lies, and on what slopes its own foot does.
fn axes_on_roof(faces: vec3f, solid: Solid) -> mat2x3f {
  let slant = length(faces.xy);
  if slant < LEVEL_ROOF {
    let way = way_along(solid);
    return mat2x3f(vec3f(way, 0), vec3f(-way.y, way.x, 0));
  }
  let along = vec3f(-faces.y, faces.x, 0) / slant;
  return mat2x3f(along, cross(faces, along));
}
const LEVEL_ROOF = 0.05;

fn on_roof(drawn: Drawn, solid: Solid, dress: Dress, moves: mat2x3f) -> OnRoof {
  let faces = drawn.turned;
  let axes = axes_on_roof(faces, solid);
  var on: OnRoof;
  on.at = drawn.spot.xyz * axes;
  on.pixel = max(vec2f(length(axes[0] * moves), length(axes[1] * moves)), vec2f(0.0001));
  if CLOSE {
    let off = drawn.at.xy - eye.pixels / 2;
    on.at = drawn.middle.xy + off.x * drawn.moves.xy + off.y * drawn.moves.zw;
    on.pixel = vec2f(length(drawn.moves.xz), length(drawn.moves.yw));
  }
  on.is_level = length(faces.xy) < LEVEL_ROOF;
  on.behind = drawn.edge.yz;
  on.lamp = drawn.lamp;
  on.pen = pen_there(drawn);
  on.inked = eye.inked;
  on.colour = dress.roof;
  on.walls = dress.wall;
  on.seed = seed_of(solid);
  on.own = strewn(vec3i(on.seed, 1, 1));
  return on;
}

fn roof_there(drawn: Drawn, solid: Solid, dress: Dress, moves: mat2x3f) -> Painted {
  let sort = sort_of(drawn.of_whom.x);
  var on = on_roof(drawn, solid, dress, moves);
  let is_lid = drawn.turned.z > 0.3;
  if sort == BEAM { return beam_of(on); }
  if sort == ROD {
    let pixel = length(vec2f(length(moves[0]), length(moves[1])));
    return rod_painted(on, u32(drawn.edge.x), (drawn.spot.w - 0.5) * drawn.edge.y, pixel);
  }
  // A bridge has one bay on its deck and on the paths beside it, and a roof has none.
  let is_on_bridge = bays_of(drawn.of_whom.x) > 0;
  if is_on_bridge && sort == RIM { return path_on_deck(on); }
  if is_on_bridge {
    let to_left = drawn.edges.x / max(drawn.edges.x + drawn.edges.z, 0.001) - 0.5;
    let at = vec2f(drawn.spot.w * drawn.edge.x, to_left * width_of_deck(solid));
    return road_on_deck(on, at, drawn.edge.x, width_of_deck(solid));
  }
  if sort == DECK {
    on.rim = rim_on(drawn.of_whom.x);
    if on.rim > 0 { on.sides = sides_with_rim(drawn.of_whom.x, axes_on_roof(drawn.turned, solid)); }
  }
  if sort == RIM { return rim_of(on); }
  if sort < UNIT {
    let roof = roof_of(dress.roofing, on);
    if sort == SLOPE && has_ridge(solid) {
      let down = (ridge_of(solid) - drawn.spot.z) / max(length(drawn.turned.xy), 0.05);
      return capped_roof(roof, on, down);
    }
    return with_rim(roof, on);
  }
  // What stands on a roof comes out of it with its colour, and turns into its own.
  // The legs of a tank are far thinner than any of its sides.
  var thing: Painted;
  if sort == UNIT { thing = unit_of(on, is_lid); } else { thing = tank_of(on, is_lid, drawn.edge.x < 0.4); }
  if sort == UNIT && is_lid && dress.walls == SLAB && on.own.z <= 0.72 {
    thing = vented_lid(thing, drawn.edges);
  }
  thing.colour = mix(on.colour, thing.colour, drawn.before.w);
  return thing;
}

// The four sides of a flat roof, as `OnRoof` has those with a rim.
fn sides_with_rim(face: u32, axes: mat2x3f) -> mat3x4f {
  let first = mat2x3f(side_with_rim(face, 0, axes), side_with_rim(face, 1, axes));
  let last = mat2x3f(side_with_rim(face, 2, axes), side_with_rim(face, 3, axes));
  return transpose(mat4x3f(first[0], first[1], last[0], last[1]));
}

// Which way the roof lies from one of its sides, and how far along that way the side is. One without a rim is far off.
fn side_with_rim(face: u32, side: u32, axes: mat2x3f) -> vec3f {
  if !has_rim(face, side) { return vec3f(0, 0, -FAR_OFF); }
  let begins = corner_of(face, side) * axes;
  let way = normalize(corner_of(face, (side + 1) % 4) * axes - begins);
  let left = vec2f(-way.y, way.x);
  return vec3f(left, dot(left, begins));
}
const FAR_OFF = 1000.0;
