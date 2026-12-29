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
