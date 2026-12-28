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

// What patterns are made of. Only `brick` is read here.
@group(0) @binding(6) var round_again: sampler;
@group(0) @binding(7) var brick: texture_3d<f32>;
// What covers the ground, as `cover.wgsl` in the kit reads it.
@group(0) @binding(8) var cover_colours: texture_2d<f32>;
@group(0) @binding(9) var cover_rest: texture_2d<f32>;
@group(0) @binding(10) var cover_between: sampler;
// The noise names these two as well. Nothing here reads them, so nothing is bound to them.
@group(0) @binding(11) var ranges: texture_3d<f32>;
@group(0) @binding(12) var cells: texture_3d<f32>;

struct Drawn {
  @builtin(position) at: vec4f,
  // Where a spot of the face lies, from the place of its building: to the east, to the north and up, in metres. Of a wall,
  // the last number says how far along its edge that is, as a share of the edge.
  @location(0) spot: vec4f,
  // Which way the face looks, as the eye sees it, and in the axes of the building.
  @location(1) @interpolate(flat) faces: vec3f,
  @location(2) @interpolate(flat) turned: vec3f,
  // How long the edge is that a wall stands on, in metres. Then how far along the wall, and how far up, the eye sees what
  // lies a metre behind it.
  @location(3) @interpolate(flat) edge: vec3f,
  // The face, the row of its building, and the ball that it stands on.
  @location(4) @interpolate(flat) of_whom: vec3u,
  // How far it is from here to each edge of the face, in pixels.
  @location(5) @interpolate(linear) edges: vec4f,
  // The place on the ground right under this one, as the cover is drawn: as if all ground lay as high as the middle of the
  // picture. Then how far the ground has risen out of the picture from above.
  @location(6) under: vec4f,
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
  if risen < 1 {
    let ground = cover_at(drawn.under.xyz, eye);
    let root = mix(sqrt(ground.colour), sqrt(painted.colour), risen);
    painted = Painted(root * root, risen * painted.glass, risen * painted.gives, 1);
    open = mix(1, open, risen);
    if sort != WALL && sort != BARE_WALL { faces = leaning(faces, (1 - risen) * ground.leans); }
  }
  // The rim of a roof is narrow. What counts of it is the edge on its outer side, and that at its foot on the inner one.
  let spot = vec2f(open, told_edge(drawn.edges, sort == RIM));
  return packed(Surface(drawn.of_whom.z | ON_GROUND, spot, faces, painted.colour, painted.glass, painted.gives, 1));
}

fn wall_there(drawn: Drawn, solid: Solid, dress: Dress, moves: mat2x3f) -> Painted {
  let face = drawn.of_whom.x;
  let right = vec3f(-drawn.turned.y, drawn.turned.x, 0);
  var on: OnWall;
  on.at = vec2f(drawn.spot.w * drawn.edge.x, drawn.spot.z);
  on.pixel = max(vec2f(length(right * moves), length(vec3f(0, 0, 1) * moves)), vec2f(0.0001));
  on.edge = drawn.edge.x;
  on.behind = drawn.edge.yz;
  on.area = area_of(solid);
  on.colour = dress.wall;
  on.seed = seed_of(solid);
  on.side = side_of(face);
  on.own = strewn(vec3i(on.seed, 1, 1));
  on.walls = vec2f(walls_begin(solid), walls_end(solid));
  if sort_of(face) == BARE_WALL { return bare_wall(on); }

  let ends = ends_of(dress.walls, on.walls.x, on.walls.y);
  on.floors = vec2f(on.walls.x + ends.shops, on.walls.y - ends.top);
  let high = on.floors.y - on.floors.x;
  // A wall that is lower than one floor has no windows.
  if high < 0.7 * floor_of(solid) { return bare_wall(on); }
  on.cell = vec2f(on.edge / bays_of(face), high / max(round(high / floor_of(solid)), 1));
  on.grid = (on.at - vec2f(0, on.floors.x)) / on.cell;
  on.step = on.pixel / on.cell;
  on.lost = max(lost(on.step.x), lost(on.step.y));
  on.chance = mix(strewn(vec3i(vec2i(floor(on.grid)), on.seed + 7 * on.side)), vec3f(0.5), on.lost);
  return wall_of(dress.walls, on);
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
  if sort == RIM { return rim_of(on); }
  if sort == UNIT { return unit_of(on, is_lid); }
  // The legs of a tank are far thinner than any of its sides.
  if sort == TANK { return tank_of(on, is_lid, drawn.edge.x < 0.4); }
  return roof_of(dress.roofing, on);
}
