// Iron stairs on the front of a house: a platform under the windows of each floor with a rail round it, a steep flight up
// to the next, and a ladder from the last one to the roof.
//
// As with all that stands out of a wall, none of it is a shape of its own. The iron is thin, and somebody looks through it.
// So each pixel finds out how much of it lies on a straight way out from its spot of the wall. The way to the eye gives
// what is seen, and the way to the lamp gives the shade on the wall.

// How far a platform comes out of the wall, and between which two depths a flight lies. How high a rail is.
const PLATFORM = 0.95;
const FLIGHT = vec2f(0.22, 0.76);
const RAIL = 0.92;

// Where the stairs of a front are, in metres.
struct Stairs {
  // How far one stands from the next, and half of how long a platform is.
  every: f32,
  half: f32,
  // How high the lowest platform lies and the highest, and how far each is from the next.
  first: f32,
  last: f32,
  rise: f32,
  // How much a flight climbs for each metre along the wall. It is less than 0 where it climbs to the left.
  steep: f32,
}

// The share of a pixel that iron covers on a way out from the wall, for each sort of its pieces.
struct Iron {
  // What lies level, or nearly so: the slats of a platform, and the steps.
  slats: f32,
  steps: f32,
  // What stands upright: rails, the sides of a flight, and ladders.
  bars: f32,
}

// Houses of four to eight floors have them, two of three. They are black, or rusty.
fn with_iron_stairs(wall: Painted, on: OnWall, window: Window) -> Painted {
  let has_some = on.walls.y > 11 && on.walls.y < 27 && on.area < 700 && on.own.y > 0.42;
  let bays = round(on.edge / on.cell.x);
  if !has_some || bays < 3 { return wall; }
  let many = max(round(bays / (4 + floor(3 * on.own.x))), 1);
  let every = on.edge / many;
  let half = min(0.95 * on.cell.x, 0.45 * every);
  // Each platform lies a little under the windows of its floor, and none lies right under the roof.
  let first = on.floors.x + (window.begins.y - 0.06) * on.cell.y;
  let floors = floor((on.floors.y - 0.1 * on.cell.y - first) / on.cell.y);
  let steep = select(-1.0, 1.0, on.own.z > 0.4) * (on.cell.y - 0.2) / (1.6 * half);
  let stairs = Stairs(every, half, first, first + floors * on.cell.y, on.cell.y, steep);
  let paint = select(vec3f(0.028, 0.027, 0.027), vec3f(0.13, 0.055, 0.035), on.own.x > 0.72);

  let close = close_to(on);
  if close == 0 { return with_iron(wall, iron_from_afar(on, on.behind, stairs), iron_from_afar(on, way_to_lamp(on), stairs), paint, on); }
  let near = with_iron(wall, iron_there(on, on.behind, on.pixel, stairs), iron_there(on, way_to_lamp(on), on.pixel + 0.012, stairs), paint, on);
  if close == 1 { return near; }
  return mixed(with_iron(wall, iron_from_afar(on, on.behind, stairs), iron_from_afar(on, way_to_lamp(on), stairs), paint, on), near, close);
}

// Lays iron over a wall, and the shade that it throws there.
fn with_iron(wall: Painted, seen: Iron, thrown: Iron, paint: vec3f, on: OnWall) -> Painted {
  var result = wall;
  result.lamp *= (1 - thrown.slats) * (1 - thrown.steps) * (1 - thrown.bars);
  let level = 1 - (1 - seen.slats) * (1 - seen.steps);
  // Whatever lies level is worn bright by feet and rain.
  result = covered_by(result, 1.7 * paint + 0.012, level);
  result.lamp *= mix(1, lamp_on_side(vec2f(0, 1), on), level);
  return covered_by(result, paint, seen.bars);
}

// How far a spot lies from the middle of its stairs, along the wall. Whatever is seen of them, or their shade, reaches so
// far aside. Past the last stairs of a front there are none, so that is far off.
fn aside_of(on: OnWall, reaches: f32, stairs: Stairs) -> f32 {
  let along = (on.at.x + reaches / 2) / stairs.every;
  let is_there = along > 0 && along * stairs.every < on.edge;
  return select(1000.0, (fract(along) - 0.5) * stairs.every - reaches / 2, is_there);
}

// The platform that a way out from the wall comes over last, by how high it lies. Where there is none, that is far off.
fn platform_under(high: f32, stairs: Stairs) -> f32 {
  let under = stairs.first + floor((high - stairs.first) / stairs.rise) * stairs.rise;
  return select(under, -1000, under < stairs.first - 0.1 || under > stairs.last + 0.1);
}

// From afar each piece has the share that it covers in the mean.
fn iron_from_afar(on: OnWall, way: vec2f, stairs: Stairs) -> Iron {
  let reach = PLATFORM * max(way.y, 0.02);
  let aside = aside_of(on, PLATFORM * way.x, stairs);
  let high = platform_under(on.at.y + reach + on.pixel.y / 2, stairs);
  let inside = band(aside + PLATFORM / 2 * way.x, -stairs.half, stairs.half, on.pixel.x);
  let platform = inside * band(on.at.y, high - reach, high, on.pixel.y);

  let middle = (FLIGHT.x + FLIGHT.y) / 2;
  let below = platform_under(on.at.y + middle * way.y, stairs);
  let over = on.at.y + middle * way.y - below - foot_of(stairs) - stairs.steep * (aside + middle * way.x);
  let wide = (FLIGHT.y - FLIGHT.x) * abs(way.y - stairs.steep * way.x) / 2 + 0.1;
  let climbs = band(over, -wide, wide, on.pixel.y + abs(stairs.steep) * on.pixel.x) * is_climbed(below, stairs)
    * band(aside + middle * way.x, -0.8 * stairs.half, 0.8 * stairs.half, on.pixel.x);
  return Iron(0.56 * platform, 0.6 * climbs, 0.24 * platform);
}

// How high the middle of a flight lies over the platform that it starts from.
fn foot_of(stairs: Stairs) -> f32 {
  return stairs.rise / 2;
}

// Whether a flight goes up from a platform. None does from the last.
fn is_climbed(high: f32, stairs: Stairs) -> f32 {
  return step(high, stairs.last - 0.1) * step(0, high);
}

fn iron_there(on: OnWall, out: vec2f, pixel: vec2f, stairs: Stairs) -> Iron {
  let way = vec2f(out.x, max(out.y, 0.02));
  let side = aside_of(on, PLATFORM * way.x, stairs);
  let ends = PLATFORM * way;
  let high = platform_under(on.at.y + ends.y, stairs);

  // The platform: slats along the wall with gaps between them, in a frame.
  let deep = (high - on.at.y) / way.y;
  let step_ = pixel.y / way.y;
  let slats = max(stripe(deep / 0.07, 0, 0.56, step_ / 0.07), band(deep, PLATFORM - 0.05, PLATFORM, step_));
  let slatted = slats * band(deep, 0, PLATFORM, step_) * band(side + deep * way.x, -stairs.half, stairs.half, pixel.x);

  // The rail before it, and the two at its ends.
  let front = vec2f(side + ends.x, on.at.y + ends.y - high);
  let before = railed(front, stairs.half, pixel) * band(front.x, -stairs.half, stairs.half, pixel.x);
  var bars = before;
  for (var end = -1.0; end < 2; end += 2) {
    // How far out the way goes past this end, and how large a pixel is there.
    let slow = select(-1.0, 1.0, way.x > 0) * max(abs(way.x), 0.001);
    let past = (end * stairs.half - side) / slow;
    let wide = vec2f(pixel.x / abs(slow), pixel.y);
    let up = on.at.y + past * way.y;
    let rail = railed(vec2f(past - PLATFORM / 2, up - platform_under(up, stairs)), PLATFORM / 2, wide);
    bars = 1 - (1 - bars) * (1 - rail * band(past, 0, PLATFORM, wide.x));
  }

  // The flight: steps between two sides, and a rail for the hand.
  let middle = (FLIGHT.x + FLIGHT.y) / 2;
  let below = platform_under(on.at.y + middle * way.y, stairs);
  let is_one = is_climbed(below, stairs);
  let steepest = way.y - stairs.steep * way.x;
  let gone = select(-1.0, 1.0, steepest > 0) * max(abs(steepest), 0.05);
  let meets = (below + foot_of(stairs) + stairs.steep * side - on.at.y) / gone;
  let along = side + meets * way.x;
  let slant = pixel.y + abs(stairs.steep) * pixel.x;
  let on_it = band(along, -0.8 * stairs.half, 0.8 * stairs.half, pixel.x);
  let steps = is_one * on_it * band(meets, FLIGHT.x, FLIGHT.y, slant / abs(gone))
    * stripe(along / 0.23, 0, 0.62, slant / abs(gone) * abs(way.x) / 0.23 + pixel.x / 0.23);
  for (var which = 0u; which < 2; which += 1) {
    let at = vec2f(side, on.at.y) + FLIGHT[which] * way;
    let over = at.y - below - foot_of(stairs) - stairs.steep * at.x;
    let held = band(at.x, -0.8 * stairs.half, 0.8 * stairs.half, pixel.x) * is_one;
    let hand = f32(which) * band(over, 0.86, 0.91, slant);
    bars = 1 - (1 - bars) * (1 - held * max(band(over, -0.11, 0.11, slant), hand));
  }

  // The ladder to the roof, and the one that hangs over the street.
  let up_it = vec2f(side, on.at.y) + 0.3 * way - vec2f(-sign(stairs.steep) * 0.55 * stairs.half, 0);
  let down_it = vec2f(side, on.at.y) + (PLATFORM - 0.1) * way - vec2f(sign(stairs.steep) * 0.62 * stairs.half, 0);
  let ladders = laddered(up_it, stairs.last, on.walls.y + 0.7, pixel) + laddered(down_it, stairs.first - 2.3, stairs.first + 0.9, pixel);
  return Iron(slatted, steps, 1 - (1 - bars) * (1 - saturate(ladders)));
}

// A rail: thin bars between a lower and an upper one, and a post at each end. `at` counts from the middle of its foot.
fn railed(at: vec2f, half: f32, pixel: vec2f) -> f32 {
  let bars = stripe(at.x / 0.115, 0, 0.13, pixel.x / 0.115) * band(at.y, 0, RAIL, pixel.y);
  let level = band(at.y, RAIL - 0.045, RAIL, pixel.y) + band(at.y, 0.06, 0.09, pixel.y);
  let posts = band(abs(at.x), half - 0.035, half, pixel.x) * band(at.y, 0, RAIL, pixel.y);
  return saturate(max(max(bars, level), posts));
}

// A ladder between two heights: two rails and a rung every 30 cm.
fn laddered(at: vec2f, from_: f32, to: f32, pixel: vec2f) -> f32 {
  let rails = band(abs(at.x), 0.19, 0.225, pixel.x);
  let rungs = stripe(at.y / 0.3, 0, 0.075, pixel.y / 0.3) * band(at.x, -0.2, 0.2, pixel.x);
  return max(rails, rungs) * band(at.y, from_, to, pixel.y);
}
