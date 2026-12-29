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
  // How much of the lamp its own shapes leave to it, from 0 to 1. It is 1 on whatever is flat.
  lamp: f32,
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
  // Where the spot lies in its bay, from the middle of the foot of the bay, in metres.
  here: vec2f,
  // The way to the lamp: along the wall, up it, and out of it. It is 1 long, or 0 where no lamp throws a shadow.
  lamp: vec3f,
  // How wide a line of the pen is there, in metres, and how much of the picture is ink and colour, from 0 to 1.
  pen: f32,
  inked: f32,
}

// How many metres of a wall are taken by the shops at its foot, and by what closes it at its top.
struct Ends {
  shops: f32,
  top: f32,
}

fn ends_of(sort: u32, begins: f32, ends: f32) -> Ends {
  let is_tall = ends > 30;
  // Shops stand on the street, under a front of brick, stone or glass.
  let has_shops = begins <= 0 && ends > 7
    && (sort == PUNCHED || sort == PIERS || sort == GLASS || sort == RIBBON || sort == FINS || sort == PARADE);
  let shops = select(0, select(4.4, 5.6, ends > 60), has_shops);
  if sort == PUNCHED || sort == PIERS || sort == PARADE { return Ends(shops, select(0.9, 1.5, is_tall)); }
  if sort == WINDOWED || sort == TIMBER || sort == BOARDED { return Ends(0, 0.25); }
  if sort == HOUSE { return Ends(0.3, 0.15); }
  return Ends(shops, 0.8);
}

// A wall of a sort with all that is on it. All of `known` is given but for its floors, its bays, and what follows from
// them. A floor is about so high, in metres, and so many bays lie along the wall.
fn wall_with_floors(known: OnWall, sort: u32, floor_high: f32, bays: f32) -> Painted {
  var on = known;
  let ends = ends_of(sort, on.walls.x, on.walls.y);
  on.floors = vec2f(on.walls.x + ends.shops, on.walls.y - ends.top);
  let high = on.floors.y - on.floors.x;
  // A wall that is lower than one floor has no windows.
  if high < 0.7 * floor_high { return bare_wall(on); }
  on.cell = vec2f(on.edge / bays, high / max(round(high / floor_high), 1));
  on.grid = (on.at - vec2f(0, on.floors.x)) / on.cell;
  on.here = (fract(on.grid) - vec2f(0.5, 0)) * on.cell;
  on.step = on.pixel / on.cell;
  on.lost = max(lost(on.step.x), lost(on.step.y));
  on.chance = mix(strewn(vec3i(vec2i(floor(on.grid)), on.seed + 7 * on.side)), vec3f(0.5), on.lost);
  return wall_of(sort, on);
}

// A wall without anything on it: the wash of its colour, uneven as a hand lays it, with its bricks where somebody stands
// close enough to see them.
fn bare_wall(on: OnWall) -> Painted {
  let at = vec3f(on.at, f32(on.seed & 0xff) * 3.7);
  let pixel = max(on.pixel.x, on.pixel.y);
  let patches = hills(at / 13, pixel / 13).w;
  // Rain draws dirt down a wall, so its streaks stand upright.
  let streaks = hills(at * vec3f(0.7, 0.09, 1), 0.7 * pixel).w;
  var colour = on.colour * (1 + 0.1 * patches + 0.09 * streaks);
  colour *= 1 - 0.12 * smoothstep(7, 0, on.at.y - on.walls.x) * (0.6 + 0.4 * streaks);
  return with_bricks(Painted(colour, 0, vec3f(0), 1, 1), on);
}

fn plain_wall(on: OnWall) -> Painted {
  return bare_wall(on);
}

// Vertical planks, dark posts and cross beams. A slatted door admits light without glass.
fn boarded_wall(on: OnWall) -> Painted {
  let board = 0.18 + 0.08 * on.own.z;
  let along = on.at.x / board;
  let tone = strewn(vec3i(i32(floor(along)), on.seed, on.side)).x;
  let seam = stripe(along, 0, 0.09, on.pixel.x / board);
  let grain = hills(vec3f(on.at * vec2f(16, 0.6), f32(on.seed & 255)), 16 * on.pixel.x).w;
  var wall = bare_wall(on);
  wall.colour *= (1 - 0.5 * seam) * (1 + 0.18 * grain + (tone - 0.5) * 0.46 * (1 - lost(on.pixel.x / board)));
  let posts = stripe(on.grid.x + 0.035, 0, 0.07, on.step.x);
  let beams = stripe(on.grid.y, 0, 0.09, on.step.y) * has_floors(on);
  let eaves = band(on.at.y, on.floors.y, on.walls.y, on.pixel.y);
  wall = covered_by(wall, on.colour * 0.44, max(posts, max(beams, eaves)));
  let door = floor(on.own.y * max(round(on.edge / on.cell.x), 1)) + 0.5;
  let aside = on.at.x - door * on.cell.x;
  let up = on.at.y - on.walls.x;
  let wide = min(0.8, 0.4 * on.cell.x);
  let leaf = band(aside, -wide, wide, on.pixel.x) * band(up, 0.15, min(2.1, on.cell.y - 0.1), on.pixel.y);
  let lattice = stripe(aside / 0.087, 0, 0.41, on.pixel.x / 0.087);
  let light = band(up, 0.65, 1.8, on.pixel.y) * (1 - lattice);
  return covered_by(wall, mix(on.colour * 0.34, vec3f(0.47, 0.36, 0.22), light), leaf);
}

// A solid wall with a window in every bay, a ledge of stone at its top, shops at its foot, and on many a house iron stairs.
fn punched_wall(on: OnWall) -> Painted {
  let window = window_in_stone(on);
  let wall = with_air_units(wall_over_shops(on, window), on, window);
  return with_iron_stairs(with_shops(with_ledge(wall, on, stone_beside(on.colour)), on), on, window);
}

// The same without the iron, and without the boxes that cool the air.
fn parade_wall(on: OnWall) -> Painted {
  let window = window_in_stone(on);
  let wall = with_shutters(wall_over_shops(on, window), on, window);
  return with_shops(with_ledge(wall, on, stone_beside(on.colour)), on);
}

fn window_in_stone(on: OnWall) -> Window {
  let half = 0.2 + 0.05 * on.own.x;
  let low = 0.24 + 0.05 * on.own.y;
  // Two of three such houses have stone over their windows.
  let hood = select(0, 0.15, on.own.x >= 0.35);
  return Window(vec2f(0.5 - half, low), vec2f(0.5 + half, 0.8 + 0.04 * on.own.z), 0.2, vec2f(0.08, 0.06), 0.93, hood);
}

fn wall_over_shops(on: OnWall, window: Window) -> Painted {
  let stone = stone_beside(on.colour);
  let wall = with_windows(with_stone(bare_wall(on), on, stone), on, window, stone, DARK_PANE, HOMES);
  if window.hood == 0 { return wall; }
  return with_lintels(wall, on, window, stone);
}

// A solid wall with a window in every bay and a door, and nothing else on it. People have built so for thousands of years.
fn windowed_wall(on: OnWall) -> Painted {
  let stone = stone_beside(on.colour);
  let half = 0.15 + 0.06 * on.own.x;
  // Every third house has a bar of stone or of wood over its windows.
  let hood = select(0, 0.08, on.own.z > 0.65);
  let window = Window(vec2f(0.5 - half, 0.32), vec2f(0.5 + half, 0.76 + 0.05 * on.own.z), 0.2, vec2f(0.07, 0.05), 0.92, hood);
  var wall = with_windows(bare_wall(on), on, window, stone, DARK_PANE, HOMES);
  if hood > 0 { wall = with_lintels(wall, on, window, stone); }
  return with_own_door(with_shutters(wall, on, window), on, window);
}

// A frame of dark wood on a foot of stone, with plaster between its beams. Posts stand between the bays and beside each
// window, a beam lies under every floor, and on two houses of three braces run aslant from the posts to the windows.
const SILL_OF_TIMBER = 0.36;
fn timber_wall(on: OnWall) -> Painted {
  let wood = mix(vec3f(0.055, 0.038, 0.027), vec3f(0.12, 0.082, 0.055), on.own.x);
  let window = Window(vec2f(0.3, SILL_OF_TIMBER), vec2f(0.7, 0.8), 0.07, vec2f(0.06, 0.05), 0.86, 0);
  let thick = 0.09 / on.cell;
  let posts = stripe(on.grid.x + thick.x, 0, 2 * thick.x, on.step.x)
    + stripe(on.grid.x, window.begins.x - thick.x, window.begins.x, on.step.x)
    + stripe(on.grid.x, window.ends.x, window.ends.x + thick.x, on.step.x);
  let beams = stripe(on.grid.y + thick.y, 0, 2.6 * thick.y, on.step.y)
    + stripe(on.grid.y, window.begins.y - thick.y, window.begins.y, on.step.y)
    + stripe(on.grid.y, window.ends.y, window.ends.y + thick.y, on.step.y);
  // How far a spot lies from the nearest post between two bays, and how high it lies over its floor.
  let aside = min(fract(on.grid.x), 1 - fract(on.grid.x));
  let climbs = window.begins.y / window.begins.x;
  let slants = band(fract(on.grid.y) - climbs * aside, -1.2 * thick.y, 1.2 * thick.y, on.step.y + climbs * on.step.x)
    * band(aside, 0, window.begins.x, on.step.x);
  // Where the eye loses the braces, their share of a bay is left: two of them, each as wide as the way to the window.
  let braces = step(0.33, on.own.z) * mix(slants, 4.8 * thick.y * window.begins.x, on.lost);
  let frame = has_floors(on) * saturate(max(max(posts, beams), braces));

  var wall = covered_by(bare_wall(on), stone_beside(on.colour) * 0.7, band(on.at.y, on.walls.x - 1, on.walls.x + 0.4, on.pixel.y));
  wall = covered_by(wall, wood, 0.92 * frame);
  wall = with_windows(wall, on, window, wood, DARK_PANE, HOMES);
  return with_own_door(with_shutters(wall, on, window), on, window);
}

// A door of boards in one bay of the lowest floor. It takes the place of the window there, and leaves its upper end as a
// light over the door.
const DOOR_HIGH = 2.05;
fn with_own_door(wall: Painted, on: OnWall, window: Window) -> Painted {
  let bays = round(on.edge / on.cell.x);
  let bay = floor(min(on.own.y, 0.999) * bays) + 0.5;
  let half = (window.ends.x - window.begins.x) / 2 * on.cell.x + 0.05;
  let aside = on.at.x - bay * on.cell.x;
  let up = on.at.y - on.walls.x;
  let leaf = band(aside, -half, half, on.pixel.x) * band(up, 0, DOOR_HIGH, on.pixel.y);
  let round = band(aside, -half - 0.12, half + 0.12, on.pixel.x) * band(up, 0, DOOR_HIGH + 0.12, on.pixel.y);
  let boards = stripe(aside / 0.17, 0, 0.1, on.pixel.x / 0.17);
  let wood = mix(vec3f(0.1, 0.06, 0.035), vec3f(0.06, 0.085, 0.07), step(0.7, on.own.x)) * (1 - 0.45 * boards);
  return covered_by(covered_by(wall, stone_beside(on.colour) * 0.9, round - leaf), wood, leaf);
}

// Pillars from the street to the roof. The windows between them lie deep, and the plate under each lies back a little.
fn piers_wall(on: OnWall) -> Painted {
  let stone = stone_beside(on.colour);
  let window = Window(vec2f(0.22, 0.24), vec2f(0.78, 0.82), 0.34, vec2f(0.08, 0.06), 1, 0);
  var wall = with_stone(bare_wall(on), on, stone);
  let between = stripe(on.grid.x, window.begins.x, window.ends.x, on.step.x) * has_floors(on);
  let plate = between * (1 - stripe(on.grid.y, window.begins.y, window.ends.y, on.step.y));
  wall.colour = mix(wall.colour, wall.colour * vec3f(0.72, 0.7, 0.68), 0.7 * plate);
  wall = with_windows(wall, on, window, stone, DARK_PANE, HOMES);
  return with_shops(with_ledge(wall, on, stone), on);
}

// Glass from floor to floor in thin frames. A band at each floor hides its edge, darker or lighter than the panes.
fn glass_wall(on: OnWall) -> Painted {
  let window = Window(vec2f(0.035, 0.02), vec2f(0.965, 0.98), 0.05, vec2f(0), 1, 0);
  let parts = parts_of(window, on);
  let inside = has_floors(on);
  let plate = stripe(on.grid.y, 0, 0.24 + 0.1 * on.own.y, on.step.y);
  let frame = mix(vec3f(0.22, 0.23, 0.24), on.colour * 1.2, 0.55) * (0.9 + 0.2 * on.own.z);
  var pane = on.colour * 0.32 * (0.8 + 0.4 * on.chance.y);
  pane = mix(pane, on.colour * mix(0.5, 1.5, on.own.x) + 0.012, plate);
  pane = mix(pane, BLIND, 0.11 * blinds_in(window, on) * (1 - plate));
  let shown = parts.pane * inside;
  let lit = lamplight(on, OFFICES) * shown * (1 - 0.7 * plate);
  let wall = Painted(mix(frame, pane, shown), shown * (0.95 - 0.35 * plate), lit, 1, 1);
  return with_shops(with_crown(with_sheen(wall, on), on), on);
}

// A band of glass for every floor, and a band of wall between one and the next.
fn ribbon_wall(on: OnWall) -> Painted {
  let window = Window(vec2f(0, 0.34), vec2f(1, 0.86), 0.16, vec2f(0.1, 0), 1, 0);
  let wall = with_windows(bare_wall(on), on, window, on.colour, vec3f(0.026, 0.034, 0.04), OFFICES);
  return with_shops(with_crown(wall, on), on);
}

// Thin blades from top to bottom, dark glass far behind them, and a dark plate at each floor.
fn fins_wall(on: OnWall) -> Painted {
  let window = Window(vec2f(0.17, 0.05), vec2f(0.83, 0.93), 0.5, vec2f(0), 1, 0);
  let plate = stripe(on.grid.y, 0.93, 1, on.step.y) + stripe(on.grid.y, 0, 0.18, on.step.y);
  let pane = mix(DARK_PANE, on.colour * 0.16 + 0.01, 0.9 * saturate(plate));
  let wall = with_windows(bare_wall(on), on, window, on.colour, pane, OFFICES);
  return with_shops(with_crown(wall, on), on);
}

// A block of flats: the edge of every floor shows, and some bays have balconies up the whole front.
fn slab_wall(on: OnWall) -> Painted {
  let window = Window(vec2f(0.2, 0.3), vec2f(0.78, 0.84), 0.16, vec2f(0.07, 0), 1, 0);
  var wall = with_windows(bare_wall(on), on, window, on.colour, DARK_PANE, HOMES);
  let inside = has_floors(on);
  let edge = stripe(on.grid.y, 0.97, 1, on.step.y) + stripe(on.grid.y, 0, 0.05, on.step.y);
  wall.colour = mix(wall.colour, on.colour * 1.25, 0.5 * saturate(edge) * inside);
  return with_balconies(with_air_units(wall, on, window), on);
}

// A workshop or a store: ribbed sheets, and in some bays a wide window high up.
fn works_wall(on: OnWall) -> Painted {
  var wall = bare_wall(on);
  wall.colour *= 0.9 + 0.2 * stripe(on.at.x / 0.24, 0, 0.55, on.pixel.x / 0.24);
  let window = Window(vec2f(0.14, 0.45), vec2f(0.86, 0.85), 0.15, vec2f(0.08, 0.06), 0.6, 0);
  return with_windows(wall, on, window, on.colour, DARK_PANE, HOMES);
}

// The wall of a small house: boards that lie over each other, pale frames, and a few windows.
fn house_wall(on: OnWall) -> Painted {
  var wall = bare_wall(on);
  let boards = stripe(on.at.y / 0.2, 0, 0.14, on.pixel.y / 0.2);
  wall.colour *= 1.03 - 0.2 * boards;
  let window = Window(vec2f(0.3, 0.3), vec2f(0.7, 0.8), 0.1, vec2f(0.08, 0.06), 0.93, 0);
  let frame = vec3f(0.62, 0.6, 0.56);
  wall = with_windows(wall, on, window, frame, DARK_PANE, HOMES);
  if on.own.x >= 0.35 { wall = with_lintels(wall, on, window, frame); }
  return with_own_door(with_shutters(wall, on, window), on, window);
}

// Clay with small dark openings.
fn mud_wall(on: OnWall) -> Painted {
  let window = Window(vec2f(0.36, 0.34), vec2f(0.64, 0.78), 0.3, vec2f(0), 0.8, 0);
  return with_windows(bare_wall(on), on, window, on.colour, DARK_PANE, HOMES);
}

// Lays something flat over a wall. It hides the glass there, and what shines through it.
fn covered_by(wall: Painted, colour: vec3f, much: f32) -> Painted {
  return Painted(
    mix(wall.colour, colour, much),
    wall.glass * (1 - much),
    wall.gives * (1 - much),
    wall.open,
    mix(wall.lamp, 1, much),
  );
}

// 1 where a wall has floors, and 0 under them and over them.
fn has_floors(on: OnWall) -> f32 {
  return band(on.at.y, on.floors.x, on.floors.y, on.pixel.y);
}
