// What people have added to a wall: stone at its foot and its top, shops, iron stairs, and boxes that cool the rooms.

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

// Shops at the foot of a front: wide panes, a sign over each, and here and there a blind of cloth.
fn with_shops(wall: Painted, on: OnWall) -> Painted {
  let high = on.floors.x;
  if high < 4 { return wall; }
  let foot = band(on.at.y, on.walls.x - 1, high - 0.5, on.pixel.y);
  if foot == 0 { return wall; }
  // So many bays make one shop that a whole number of them fits between the corners.
  let bays = round(on.edge / on.cell.x);
  let many = max(round(bays / 2.4), 1);
  let at = on.at.x / on.edge * many;
  let wide = on.pixel.x / on.edge * many;
  let shop = strewn(vec3i(i32(floor(at)), on.seed, 100 + on.side));
  let known = 1 - lost(wide);

  let across = stripe(at, 0.06, 0.94, wide);
  let pane = across * band(on.at.y, 0.45, 0.66 * high, on.pixel.y);
  let bars = pane * stripe(on.at.x / 1.5, 0, 0.05, on.pixel.x / 1.5);
  let sign = stripe(at, 0.04, 0.96, wide) * band(on.at.y, 0.69 * high, 0.88 * high, on.pixel.y);
  let cloth = stripe(at, 0.03, 0.97, wide) * band(on.at.y, 0.52 * high, 0.76 * high, on.pixel.y) * step_of(shop.y, 0.62, known);

  let front = covered_by(wall, mix(on.colour, stone_beside(on.colour), 0.4) * 0.8, foot);
  var colour = mix(front.colour, vec3f(0.025, 0.027, 0.03), pane);
  colour = mix(colour, front.colour, bars);
  colour = mix(colour, mix(vec3f(0.14, 0.13, 0.13), sign_of(shop.x), known), 0.9 * sign);
  colour = mix(colour, cloth_of(shop.y), cloth);
  let clear = pane * (1 - bars) * (1 - cloth);
  // Three of four shops leave a lamp on at night.
  let warm = mix(vec3f(1, 0.8, 0.54), vec3f(0.85, 0.93, 1), step(0.7, shop.x));
  let gives = warm * (clear + 0.3 * sign * step_of(shop.x, 0.5, known)) * mix(0.75, step(0.25, shop.z), known);
  return Painted(colour, max(front.glass, 0.95 * clear), front.gives + gives, front.open * (1 - 0.25 * cloth), front.lamp);
}

// Whether a share by chance is over a limit. Where the eye has lost the single pieces, it is how many of them are.
fn step_of(share: f32, limit: f32, known: f32) -> f32 {
  return mix(1 - limit, step(limit, share), known);
}

// Most signs are dark or of the colour of stone, and one in five is red, blue or green.
fn sign_of(share: f32) -> vec3f {
  if share > 0.93 { return vec3f(0.05, 0.13, 0.22); }
  if share > 0.86 { return vec3f(0.36, 0.05, 0.04); }
  if share > 0.8 { return vec3f(0.04, 0.14, 0.09); }
  return select(vec3f(0.08, 0.08, 0.085), vec3f(0.35, 0.32, 0.28), share > 0.45);
}

fn cloth_of(share: f32) -> vec3f {
  if share > 0.9 { return vec3f(0.42, 0.4, 0.36); }
  return select(vec3f(0.05, 0.11, 0.08), vec3f(0.3, 0.06, 0.05), share > 0.76);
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

// Iron stairs on the front of a house of four to eight floors, black or rusty, and the shade that they throw on it.
fn with_iron_stairs(wall: Painted, on: OnWall, window: Window) -> Painted {
  let has_some = on.walls.y > 11 && on.walls.y < 27 && on.area < 700 && on.own.y > 0.42;
  let bays = round(on.edge / on.cell.x);
  if !has_some || bays < 3 { return wall; }
  let many = max(round(bays / (4 + floor(3 * on.own.x))), 1);
  let every = on.edge / many;
  let half = min(0.95 * on.cell.x, 0.45 * every);
  // Each platform lies a little under the windows of its floor.
  let up = fract(on.grid.y - window.begins.y + 0.06) * on.cell.y;
  let aside = (fract(on.at.x / every) - 0.5) * every;
  let known = 1 - lost(on.pixel.y);
  let inside = has_floors(on) * band(on.at.y, on.floors.x + 0.2 * on.cell.y, on.floors.y - 0.1 * on.cell.y, on.pixel.y);
  let iron = iron_at(aside, up, half, on) * inside;
  let shade = iron_at(aside - 0.5, fract((up + 0.7) / on.cell.y) * on.cell.y, half, on) * inside * known;
  var shaded = wall;
  shaded.colour *= 1 - 0.36 * shade;
  shaded.open *= 1 - 0.2 * shade;
  let paint = select(vec3f(0.028, 0.027, 0.027), vec3f(0.13, 0.055, 0.035), on.own.x > 0.72);
  return covered_by(shaded, paint, 0.92 * iron);
}

// How much of a pixel is iron, so far from the middle of the stairs and so far over the last platform, in metres: the
// platform, its rail, and the steep flight up to the next.
fn iron_at(aside: f32, up: f32, half: f32, on: OnWall) -> f32 {
  let platform = band(up, 0, 0.13, on.pixel.y);
  let rail = 0.3 * band(up, 0.13, 1.05, on.pixel.y) + 0.7 * band(up, 0.98, 1.07, on.pixel.y);
  let climbs = (aside / (1.6 * half) + 0.5) * (on.cell.y - 0.2) + 0.1;
  let flight = saturate((0.24 - abs(up - climbs)) / max(1.2 * on.pixel.y, 0.12) + 0.5) * band(aside, -0.84 * half, 0.84 * half, on.pixel.x);
  return saturate(platform + rail + 0.62 * flight) * band(aside, -half, half, on.pixel.x);
}
