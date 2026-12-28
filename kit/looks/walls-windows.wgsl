// The windows of a wall, and the light behind them at night.

// The window that a wall has in every bay of every floor.
struct Window {
  // Where its opening begins and ends, as shares of the bay and of the floor.
  begins: vec2f,
  ends: vec2f,
  // How far its pane lies behind the wall, in metres.
  deep: f32,
  // How wide the bars are that part the pane, in metres: the one that stands, and the one that lies.
  bars: vec2f,
  // How many of the bays have a window, as a share.
  often: f32,
  // How far a stone stands out of the wall over it, in metres. It is 0 where there is none.
  hood: f32,
}

// How a pixel is shared out between what is seen of an opening. The eye looks down, so it sees the sill before the pane.
struct Parts {
  pane: f32,
  sill: f32,
  side: f32,
}

const DARK_PANE = vec3f(0.018, 0.022, 0.026);
const BLIND = vec3f(0.5, 0.46, 0.4);

fn parts_of(window: Window, on: OnWall) -> Parts {
  let moved = window.deep * on.behind / on.cell;
  let sill_ends = min(window.begins.y + moved.y, window.ends.y);
  let across = stripe(on.grid.x, window.begins.x, window.ends.x, on.step.x);
  let hole = across * stripe(on.grid.y, window.begins.y, window.ends.y, on.step.y);
  let clear = stripe(on.grid.x, window.begins.x + max(moved.x, 0), window.ends.x + min(moved.x, 0), on.step.x);
  let pane = clear * stripe(on.grid.y, sill_ends, window.ends.y, on.step.y);
  let sill = across * stripe(on.grid.y, window.begins.y, sill_ends, on.step.y);
  return Parts(pane, sill, max(hole - pane - sill, 0));
}

// How much of a pane a blind hangs before. In half of the windows there is one, as low as somebody has left it.
fn blinds_in(window: Window, on: OnWall) -> f32 {
  let hangs = mix(window.ends.y, window.begins.y, 0.15 + 0.75 * on.chance.y);
  let one = stripe(on.grid.y, hangs, window.ends.y, on.step.y) * step(0.52, on.chance.x);
  return mix(one, 0.26, on.lost);
}

// Cuts the windows into a wall. `trim` is what their sills are made of, and `pane` how the glass looks from outside.
fn with_windows(wall: Painted, on: OnWall, window: Window, trim: vec3f, pane: vec3f, who: u32) -> Painted {
  let close = close_to(on);
  if close == 0 { return with_flat_windows(wall, on, window, trim, pane, who); }
  let deep = with_deep_windows(wall, on, window, trim, pane, who);
  if close == 1 { return deep; }
  return mixed(with_flat_windows(wall, on, window, trim, pane, who), deep, close);
}

fn with_flat_windows(wall: Painted, on: OnWall, window: Window, trim: vec3f, pane: vec3f, who: u32) -> Painted {
  let is_one = has_floors(on) * mix(step(1 - window.often, on.chance.z), window.often, on.lost);
  if is_one == 0 { return wall; }
  let parts = parts_of(window, on);
  let glass = parts.pane * is_one;
  let blind = blinds_in(window, on);
  let middle = (window.begins + window.ends) / 2;
  let half = window.bars / on.cell / 2;
  let stands = stripe(on.grid.x, middle.x - half.x, middle.x + half.x, on.step.x);
  let lies = stripe(on.grid.y, middle.y - half.y, middle.y + half.y, on.step.y);
  let bars = max(stands, lies) * glass;
  let frame = frame_of(on);

  var colour = mix(wall.colour, pane * (0.6 + 0.9 * on.chance.y), glass);
  colour = mix(colour, BLIND * (0.7 + 0.5 * on.chance.y), 0.55 * blind * glass);
  colour = mix(colour, frame, 0.8 * bars);
  colour = mix(colour, wall.colour * 0.55, parts.side * is_one);
  colour = mix(colour, mix(wall.colour, trim, 0.5) * 1.25, parts.sill * is_one);
  let clear = glass * (1 - 0.5 * blind) * (1 - 0.6 * max(stands, lies));
  // A pane lies in a niche of the wall, so it sees less of the sky.
  let open = wall.open * (1 - 0.3 * parts.side * is_one);
  let gives = lamplight(on, who) * glass * (0.75 + 0.5 * blind);
  return Painted(colour, max(wall.glass, 0.95 * clear), wall.gives + gives, open, wall.lamp);
}

// The frames of one house are all alike: painted white, or dark.
fn frame_of(on: OnWall) -> vec3f {
  return mix(vec3f(0.32, 0.31, 0.29), vec3f(0.72, 0.7, 0.66), step(0.4, on.own.y));
}

// A bar of stone over each window, and a thinner one under it.
fn with_lintels(wall: Painted, on: OnWall, window: Window, stone: vec3f) -> Painted {
  let close = close_to(on);
  if close == 0 { return with_flat_lintels(wall, on, window, stone); }
  let stones = with_stones(wall, on, window, stone);
  if close == 1 { return stones; }
  return mixed(with_flat_lintels(wall, on, window, stone), stones, close);
}

fn with_flat_lintels(wall: Painted, on: OnWall, window: Window, stone: vec3f) -> Painted {
  let over = 0.24 / on.cell.y;
  let aside = 0.12 / on.cell.x;
  let across = stripe(on.grid.x, window.begins.x - aside, window.ends.x + aside, on.step.x);
  let bars = stripe(on.grid.y, window.ends.y, min(window.ends.y + over, 1), on.step.y)
    + stripe(on.grid.y, max(window.begins.y - over / 2, 0), window.begins.y, on.step.y);
  let is_one = has_floors(on) * mix(step(1 - window.often, on.chance.z), window.often, on.lost);
  return covered_by(wall, stone * 1.08, 0.75 * across * bars * is_one);
}

// Broad streaks of a brighter sky lie aslant over a wall of glass. Each side of a building has them in places of its own.
fn with_sheen(wall: Painted, on: OnWall) -> Painted {
  let slant = fract((on.at.x + 0.85 * on.at.y) / 46 + 0.37 * f32(on.side) + on.own.x);
  let streak = smoothstep(0.62, 0.68, slant) * (1 - smoothstep(0.8, 0.86, slant)) * wall.glass;
  // What is smooth as glass is given one even wash. So a streak is a little rougher, and lighter by itself.
  return Painted(mix(wall.colour, BRIGHT_SKY, streak), wall.glass * (1 - 0.47 * streak), wall.gives, wall.open, wall.lamp);
}
const BRIGHT_SKY = vec3f(0.07, 0.114, 0.163);

// Who is behind the windows. In homes one lamp burns here and another there. In offices whole floors stay lit, or parts
// of them, and the rest is dark.
const HOMES = 0u;
const OFFICES = 1u;

// The light behind a window at night. Where windows are too small to be told apart, it is the mean of them all.
fn lamplight(on: OnWall, who: u32) -> vec3f {
  let window = vec2i(floor(on.grid));
  let house = strewn(vec3i(on.seed, 5, 5));
  let one = strewn(vec3i(window, on.seed + 31 * on.side));
  let far = vec2f(smoothstep(0.35, 0.7, on.step.x), smoothstep(0.35, 0.7, on.step.y));
  if who == HOMES {
    let share = 0.2 + 0.2 * house.x;
    let shown = step(1 - share, one.x) * (0.4 + 1.1 * one.y);
    let warm = mix(mix(vec3f(1, 0.6, 0.28), vec3f(1, 0.84, 0.6), one.z), vec3f(0.72, 0.84, 1), step(0.93, one.z));
    let all = max(far.x, far.y);
    return mix(warm, vec3f(1, 0.72, 0.44), all) * mix(shown, share * 0.95, all);
  }
  // Seven bays or so are one room, and no floor has its rooms where the next one has them.
  let level = strewn(vec3i(window.y, on.seed, 7));
  let room = strewn(vec3i(i32(floor((on.grid.x + floor(7 * level.y)) / 7)), window.y, on.seed + 31 * on.side));
  let busy = 0.1 + 0.16 * house.x;
  let whole = step(1 - busy, level.x);
  let part = step(1 - 1.1 * busy, room.x);
  let near = max(max(whole * step(0.18, one.x), part * step(0.3, one.x)), 0.1 * step(0.93, one.x));
  let along = max(0.8 * whole, 0.65 * part);
  let shown = mix(mix(near, along, far.x), 1.45 * busy, far.y) * mix(0.55 + 0.5 * room.y, 0.8, far.y);
  let hue = mix(mix(vec3f(1, 0.8, 0.54), vec3f(1, 0.95, 0.84), room.z), vec3f(0.8, 0.92, 1), step(0.84, room.z));
  return mix(hue, vec3f(1, 0.88, 0.7), far.y) * shown;
}

// High towers are lit from below at their tops, each in its own light.
fn with_crown(wall: Painted, on: OnWall) -> Painted {
  let house = strewn(vec3i(on.seed, 9, 9));
  if on.walls.y < 105 || house.x < 0.3 { return wall; }
  let run = max(0.14 * on.walls.y, 16);
  let up = (on.at.y - on.walls.y + run) / run;
  if up < 0 { return wall; }
  let cool = select(vec3f(0.8, 0.9, 1), vec3f(1, 0.93, 0.8), house.y > 0.5);
  let hue = select(vec3f(1, 0.8, 0.52), cool, house.x > 0.62);
  let gives = hue * wall.colour * 1.6 * (1 - 0.72 * up) * (1 - wall.glass);
  return Painted(wall.colour, wall.glass, wall.gives + gives, wall.open, wall.lamp);
}
