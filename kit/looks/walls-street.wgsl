// What people have added to a wall: stone at its foot and its top, and boxes that cool the rooms.

// The stone that goes with a wall: pale, with a little of the colour of the wall in it.
fn stone_beside(colour: vec3f) -> vec3f {
  return mix(vec3f(0.52, 0.47, 0.39), colour * 1.35, 0.45);
}

// The foot of a high house is of stone, and a course of it runs round the wall over the shops and under the last floor.
fn with_stone(wall: Painted, on: OnWall, stone: vec3f) -> Painted {
  let floors = on.floors;
  let foot = band(on.at.y, on.walls.x, floors.x + select(0, 2 * on.cell.y, on.walls.y > 45), on.pixel.y);
  var courses = band(on.at.y, floors.x - 0.5, floors.x + 0.05, on.pixel.y);
  if on.walls.y > 18 {
    let last = floors.y - on.cell.y;
    courses += band(on.at.y, last - 0.3, last + 0.12, on.pixel.y);
  }
  let faced = covered_by(wall, mix(on.colour, stone, 0.75), foot);
  return covered_by(faced, mix(on.colour, stone * 1.1, 0.8), saturate(courses));
}

// The ledge that closes a front at its top, on small blocks, and the shade under it.
fn with_ledge(wall: Painted, on: OnWall, stone: vec3f) -> Painted {
  let close = close_to(on);
  if close == 0 { return with_flat_ledge(wall, on, stone); }
  let deep = with_deep_ledge(wall, on, stone);
  if close == 1 { return deep; }
  return mixed(with_flat_ledge(wall, on, stone), deep, close);
}

fn with_flat_ledge(wall: Painted, on: OnWall, stone: vec3f) -> Painted {
  let top = on.walls.y;
  let high = top - on.floors.y;
  let ledge = band(on.at.y, top - 0.6 * high, top + 0.1, on.pixel.y);
  let shade = band(on.at.y, top - 1.6 * high, top - 0.6 * high, on.pixel.y);
  let blocks = band(on.at.y, top - high, top - 0.6 * high, on.pixel.y) * stripe(on.at.x / 0.6, 0.2, 0.62, on.pixel.x / 0.6);
  var under = wall;
  under.colour *= 1 - 0.16 * shade;
  under.open *= 1 - 0.45 * shade;
  return covered_by(under, stone * mix(0.95, 1.1, on.own.z), max(0.85 * ledge, 0.7 * blocks));
}

// Boxes that cool a room, in the lower half of a window here and there, with their shade under them.
fn with_air_units(wall: Painted, on: OnWall, window: Window) -> Painted {
  if on.own.z < 0.35 { return wall; }
  let close = close_to(on);
  if close == 0 { return with_flat_air_units(wall, on, window); }
  // It stands on the sill, and most of it hangs out over the street.
  let foot = middle_of(window, on) - vec2f(0, (window.ends.y - window.begins.y) / 2 * on.cell.y);
  let unit = Block(foot + vec2f(0, 0.2), vec2f(0.32, 0.2), 0.3);
  let is_one = has_floors(on) * step(0.72, on.chance.z);
  let slats = 1 - 0.22 * stripe(on.at.y / 0.034, 0, 0.4, on.pixel.y / 0.034) * (1 - lost(on.pixel.y / 0.034));
  let shaded = shaded_by(wall, on.here, unit, is_one, on);
  let boxed = with_block(shaded, on.here, unit, vec3f(0.46, 0.46, 0.44) * slats, is_one, on);
  if close == 1 { return boxed; }
  return mixed(with_flat_air_units(wall, on, window), boxed, close);
}

fn with_flat_air_units(wall: Painted, on: OnWall, window: Window) -> Painted {
  let is_one = has_floors(on) * mix(step(0.72, on.chance.z), 0.28, on.lost);
  let high = 0.42 / on.cell.y;
  let half = 0.33 / on.cell.x;
  let across = stripe(on.grid.x, 0.5 - half, 0.5 + half, on.step.x) * is_one;
  let box = across * stripe(on.grid.y, window.begins.y, window.begins.y + high, on.step.y);
  let under = across * stripe(on.grid.y, window.begins.y - 0.7 * high, window.begins.y, on.step.y);
  var shaded = wall;
  shaded.colour *= 1 - 0.4 * under;
  return covered_by(shaded, vec3f(0.46, 0.46, 0.44), 0.85 * box);
}

// A pair of shutters beside a window. A house has one paint, each room opens its shutters by a different amount.
// Leave the end of each bay for the post or the corner, and the lowest part of the wall for a door.
fn with_shutters(wall: Painted, on: OnWall, window: Window) -> Painted {
  if on.own.y < 0.28 { return wall; }
  let seen = has_floors(on) * (1 - smoothstep(0.1, 0.36, max(on.step.x, on.step.y)));
  if seen == 0 { return wall; }
  let side = select(-1.0, 1.0, on.here.x > 0);
  let half = (window.ends.x - 0.5) * on.cell.x;
  let leaf = min(half, 0.39 * on.cell.x - half - 0.04);
  if leaf <= 0.09 { return wall; }
  let high = (window.ends.y - window.begins.y) * on.cell.y;
  let middle = vec2f(side * (half + 0.04 + leaf / 2), (window.ends.y + window.begins.y) * on.cell.y / 2);
  let board = Block(middle, vec2f(leaf, high) / 2, 0.055 + 0.06 * on.chance.z);
  let at = on.here - middle;
  let panel = in_box(at, board.half - 0.06, on.pixel);
  let slats = stripe(at.y / 0.085, 0, 0.25, on.pixel.y / 0.085);
  let hinges = band(abs(at.y), high * 0.31, high * 0.31 + 0.046, on.pixel.y);
  let wood = mix(vec3f(0.15, 0.065, 0.036), vec3f(0.035, 0.105, 0.08), step(0.37, on.own.z));
  let paint = mix(wood, vec3f(0.062, 0.12, 0.17), step(0.72, on.own.z)) * (0.8 + 0.65 * on.own.x);
  let colour = paint * (1 - 0.5 * panel * slats) * (1 - 0.7 * hinges);
  let shaded = shaded_by(wall, on.here, board, seen, on);
  return with_block(shaded, on.here, board, colour, seen, on);
}

// A recessed balcony has an opening, a low parapet and a rail. The edge of the floor shades the opening below.
fn with_balconies(wall: Painted, on: OnWall) -> Painted {
  if on.own.x < 0.15 { return wall; }
  let every = select(2.0, 3.0, on.own.x < 0.42);
  let many = select(1.0, 2.0, on.own.x > 0.78);
  let bays = stripe(on.grid.x / every, 0, many / every, on.step.x / every);
  let upper = band(on.at.y, on.floors.x + on.cell.y, on.floors.y, on.pixel.y);
  let inset = stripe(on.grid.x, 0.055, 0.945, on.step.x) * bays * upper;
  let opening = stripe(on.grid.y, 0.07, 0.96, on.step.y) * inset;
  let shade = stripe(on.grid.y, 0.67, 0.96, on.step.y) * inset;
  var front = wall;
  front.colour *= 1 - 0.45 * opening;
  front.lamp *= 1 - 0.88 * shade;
  front.open *= 1 - 0.36 * opening;
  let high = min(1.03 / on.cell.y, 0.43);
  let solid = high * (0.18 + 0.57 * on.own.y);
  let stone = mix(on.colour, vec3f(0.57, 0.54, 0.49), 0.55);
  front = covered_by(front, stone, stripe(on.grid.y, 0, solid, on.step.y) * inset);
  let bars = stripe(on.at.x / 0.16, 0, 0.17, on.pixel.x / 0.16);
  let top = stripe(on.grid.y, high, high + 0.025, on.step.y);
  let rail = bars * stripe(on.grid.y, solid, high, on.step.y);
  return covered_by(front, vec3f(0.038, 0.045, 0.05), saturate(top + rail) * inset);
}
