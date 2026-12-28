// What a wall is like at a spot of it: one function for each sort in walls.ts. Each starts with the wall itself, and lays
// on it what such a wall has. The parts that several of them share stand in walls-windows.wgsl and walls-street.wgsl.

// What a spot of a building is like.
struct Painted {
  // How much of the light it throws back, for red, green and blue.
  colour: vec3f,
  // How much of the pixel is a pane of glass.
  glass: f32,
  // The light that it gives by itself. It shows at night alone.
  gives: vec3f,
  // How much of its sky is left to it, from 0 to 1: less under a ledge, and in a niche.
  open: f32,
}

// A spot of a wall, and what is known of the wall there. Lengths are in metres.
struct OnWall {
  // How far along its edge the spot lies, and how high over the ground. Then how large a pixel is there.
  at: vec2f,
  pixel: vec2f,
  // The same in windows: so many bays along, and so many floors over the lowest.
  grid: vec2f,
  step: vec2f,
  // How wide a bay is and how high a floor. A whole number of them fits, so no window is cut at a corner.
  cell: vec2f,
  // Where the wall begins and ends, and where its floors do.
  walls: vec2f,
  floors: vec2f,
  // What lies one metre behind the wall is seen so far along it, and so far up.
  behind: vec2f,
  // How long the whole edge is, and how large the plan of the building, in square metres.
  edge: f32,
  area: f32,
  colour: vec3f,
  // Numbers by chance: of the building, of this side of it, three shares of the building, and three of this window. Those
  // of a window come to a half where single windows are lost to the eye.
  seed: i32,
  side: i32,
  own: vec3f,
  chance: vec3f,
  lost: f32,
}

// How many metres of a wall are taken by the shops at its foot, and by what closes it at its top.
struct Ends {
  shops: f32,
  top: f32,
}

fn ends_of(sort: u32, begins: f32, ends: f32) -> Ends {
  let is_tall = ends > 30;
  // Shops stand on the street, under a front of brick, stone or glass.
  let has_shops = begins <= 0 && ends > 7 && (sort == PUNCHED || sort == PIERS || sort == GLASS || sort == RIBBON || sort == FINS);
  let shops = select(0, select(4.4, 5.6, ends > 60), has_shops);
  if sort == PUNCHED || sort == PIERS { return Ends(shops, select(0.9, 1.5, is_tall)); }
  if sort == HOUSE { return Ends(0.3, 0.15); }
  return Ends(shops, 0.8);
}

// A wall without anything on it: the wash of its colour, uneven as a hand lays it, with the courses of brick where
// somebody stands close enough to see them.
fn bare_wall(on: OnWall) -> Painted {
  let at = vec3f(on.at, f32(on.seed & 0xff) * 3.7);
  let pixel = max(on.pixel.x, on.pixel.y);
  let patches = hills(at / 13, pixel / 13).w;
  // Rain draws dirt down a wall, so its streaks stand upright.
  let streaks = hills(at * vec3f(0.7, 0.09, 1), 0.7 * pixel).w;
  var colour = on.colour * (1 + 0.1 * patches + 0.09 * streaks);
  colour *= 1 - 0.12 * smoothstep(7, 0, on.at.y - on.walls.x) * (0.6 + 0.4 * streaks);
  return Painted(with_courses(colour, on), 0, vec3f(0), 1);
}

// Bricks in rows, each half over two of the next, with pale mortar between them. Only a wall of a warm colour has them.
fn with_courses(colour: vec3f, on: OnWall) -> vec3f {
  let is_brick = smoothstep(0.25, 0.45, (colour.r - colour.b) / max(colour.r, 0.001));
  let wide = on.pixel / BRICK;
  if is_brick == 0 || wide.y > 0.6 { return colour; }
  let row = floor(on.at.y / BRICK.y);
  let place = vec2f(on.at.x / BRICK.x + 0.5 * (row % 2), on.at.y / BRICK.y);
  let mortar = 1 - stripe(place.x, 0.03, 0.97, wide.x) * stripe(place.y, 0.09, 0.91, wide.y);
  let tone = 0.86 + 0.28 * strewn(vec3i(i32(floor(place.x)), i32(row), on.seed)).x;
  // The mean of the bricks and their mortar is the colour of the wall, so nothing changes as they come in.
  let near = mix(colour * tone * 0.95, mix(colour, vec3f(0.5, 0.47, 0.42), 0.3), mortar);
  return mix(colour, near, is_brick * (1 - lost(wide.y)));
}
// One brick with its mortar, in metres.
const BRICK = vec2f(0.215, 0.075);

fn plain_wall(on: OnWall) -> Painted {
  return bare_wall(on);
}

// A solid wall with a window in every bay, a ledge of stone at its top, shops at its foot, and on many a house iron stairs.
fn punched_wall(on: OnWall) -> Painted {
  let stone = stone_beside(on.colour);
  let half = 0.2 + 0.05 * on.own.x;
  let low = 0.24 + 0.05 * on.own.y;
  let window = Window(vec2f(0.5 - half, low), vec2f(0.5 + half, 0.8 + 0.04 * on.own.z), 0.2, vec2f(0.08, 0.06), 0.93);
  var wall = with_stone(bare_wall(on), on, stone);
  wall = with_lintels(wall, on, window, stone);
  wall = with_windows(wall, on, window, stone, DARK_PANE, HOMES);
  wall = with_air_units(wall, on, window);
  wall = with_iron_stairs(wall, on, window);
  return with_shops(with_ledge(wall, on, stone), on);
}

// Pillars from the street to the roof. The windows between them lie deep, and the plate under each lies back a little.
fn piers_wall(on: OnWall) -> Painted {
  let stone = stone_beside(on.colour);
  let window = Window(vec2f(0.22, 0.24), vec2f(0.78, 0.82), 0.34, vec2f(0.08, 0.06), 1);
  var wall = with_stone(bare_wall(on), on, stone);
  let between = stripe(on.grid.x, window.begins.x, window.ends.x, on.step.x) * has_floors(on);
  let plate = between * (1 - stripe(on.grid.y, window.begins.y, window.ends.y, on.step.y));
  wall.colour = mix(wall.colour, wall.colour * vec3f(0.72, 0.7, 0.68), 0.7 * plate);
  wall = with_windows(wall, on, window, stone, DARK_PANE, HOMES);
  return with_shops(with_ledge(wall, on, stone), on);
}

// Glass from floor to floor in thin frames. A band at each floor hides its edge, darker or lighter than the panes.
fn glass_wall(on: OnWall) -> Painted {
  let window = Window(vec2f(0.035, 0.02), vec2f(0.965, 0.98), 0.05, vec2f(0), 1);
  let parts = parts_of(window, on);
  let inside = has_floors(on);
  let plate = stripe(on.grid.y, 0, 0.24 + 0.1 * on.own.y, on.step.y);
  let frame = mix(vec3f(0.22, 0.23, 0.24), on.colour * 1.2, 0.55) * (0.9 + 0.2 * on.own.z);
  var pane = on.colour * 0.32 * (0.8 + 0.4 * on.chance.y);
  pane = mix(pane, on.colour * mix(0.5, 1.5, on.own.x) + 0.012, plate);
  pane = mix(pane, BLIND, 0.11 * blinds_in(window, on) * (1 - plate));
  let shown = parts.pane * inside;
  let lit = lamplight(on, OFFICES) * shown * (1 - 0.7 * plate);
  let wall = Painted(mix(frame, pane, shown), shown * (0.95 - 0.35 * plate), lit, 1);
  return with_shops(with_crown(with_sheen(wall, on), on), on);
}

// A band of glass for every floor, and a band of wall between one and the next.
fn ribbon_wall(on: OnWall) -> Painted {
  let window = Window(vec2f(0, 0.34), vec2f(1, 0.86), 0.16, vec2f(0.1, 0), 1);
  let wall = with_windows(bare_wall(on), on, window, on.colour, vec3f(0.026, 0.034, 0.04), OFFICES);
  return with_shops(with_crown(wall, on), on);
}

// Thin blades from top to bottom, dark glass far behind them, and a dark plate at each floor.
fn fins_wall(on: OnWall) -> Painted {
  let window = Window(vec2f(0.17, 0.05), vec2f(0.83, 0.93), 0.5, vec2f(0), 1);
  let plate = stripe(on.grid.y, 0.93, 1, on.step.y) + stripe(on.grid.y, 0, 0.18, on.step.y);
  let pane = mix(DARK_PANE, on.colour * 0.16 + 0.01, 0.9 * saturate(plate));
  let wall = with_windows(bare_wall(on), on, window, on.colour, pane, OFFICES);
  return with_shops(with_crown(wall, on), on);
}

// A block of flats: the edge of every floor shows, and every second one has balconies in every second bay.
fn slab_wall(on: OnWall) -> Painted {
  let window = Window(vec2f(0.2, 0.3), vec2f(0.78, 0.84), 0.16, vec2f(0.07, 0), 1);
  var wall = with_windows(bare_wall(on), on, window, on.colour, DARK_PANE, HOMES);
  let inside = has_floors(on);
  if on.own.x > 0.5 {
    let bays = stripe(on.grid.x / 2, 0.5, 1, on.step.x / 2) * inside;
    let niche = 0.75 * bays * stripe(on.grid.y, 0.34, 0.95, on.step.y);
    wall.colour = mix(wall.colour, wall.colour * 0.35, niche);
    wall.open *= 1 - 0.4 * niche;
    let rail = 0.85 * bays * stripe(on.grid.y, 0.02, 0.34, on.step.y);
    wall = covered_by(wall, mix(on.colour * 1.1, vec3f(0.5, 0.5, 0.48), 0.4), rail);
  }
  let edge = stripe(on.grid.y, 0.97, 1, on.step.y) + stripe(on.grid.y, 0, 0.05, on.step.y);
  wall.colour = mix(wall.colour, on.colour * 1.25, 0.5 * saturate(edge) * inside);
  return with_air_units(wall, on, window);
}

// A workshop or a store: ribbed sheets, and in some bays a wide window high up.
fn works_wall(on: OnWall) -> Painted {
  var wall = bare_wall(on);
  wall.colour *= 0.9 + 0.2 * stripe(on.at.x / 0.24, 0, 0.55, on.pixel.x / 0.24);
  let window = Window(vec2f(0.14, 0.45), vec2f(0.86, 0.85), 0.15, vec2f(0.08, 0.06), 0.6);
  return with_windows(wall, on, window, on.colour, DARK_PANE, HOMES);
}

// The wall of a small house: boards that lie over each other, pale frames, and a few windows.
fn house_wall(on: OnWall) -> Painted {
  var wall = bare_wall(on);
  let boards = stripe(on.at.y / 0.2, 0, 0.14, on.pixel.y / 0.2);
  wall.colour *= 1.03 - 0.2 * boards;
  let window = Window(vec2f(0.3, 0.3), vec2f(0.7, 0.8), 0.1, vec2f(0.08, 0.06), 0.93);
  let frame = vec3f(0.62, 0.6, 0.56);
  wall = with_lintels(wall, on, window, frame);
  return with_windows(wall, on, window, frame, DARK_PANE, HOMES);
}

// Clay with small dark openings.
fn mud_wall(on: OnWall) -> Painted {
  let window = Window(vec2f(0.36, 0.34), vec2f(0.64, 0.78), 0.3, vec2f(0), 0.8);
  return with_windows(bare_wall(on), on, window, on.colour, DARK_PANE, HOMES);
}

// Lays something flat over a wall. It hides the glass there, and what shines through it.
fn covered_by(wall: Painted, colour: vec3f, much: f32) -> Painted {
  return Painted(mix(wall.colour, colour, much), wall.glass * (1 - much), wall.gives * (1 - much), wall.open);
}

// 1 where a wall has floors, and 0 under them and over them.
fn has_floors(on: OnWall) -> f32 {
  return band(on.at.y, on.floors.x, on.floors.y, on.pixel.y);
}
