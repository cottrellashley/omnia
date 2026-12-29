// What stands out of a wall and what lies back in it, for somebody who stands close: blocks of stone, the niche of a
// window, its frame and its sashes, and the shade that they throw.
//
// None of it is a shape of its own. A wall is one flat face, and each of its pixels finds out what the eye meets first on
// its way to that spot. `behind` of OnWall says how far the way of the eye moves for each metre that it goes into the
// wall. The way to the lamp is followed in the same manner, and that gives the shade.

// How close somebody has come, from 0 to 1. From about where a pixel holds half of a sill, what stands out of a wall is
// told, and not only its colour.
fn close_to(on: OnWall) -> f32 {
  if !CLOSE { return 0; }
  return 1 - smoothstep(0.03, 0.07, max(on.pixel.x, on.pixel.y));
}

// How far the way to the lamp moves along the wall and up it, for each metre that it goes out.
fn way_to_lamp(on: OnWall) -> vec2f {
  return on.lamp.xy / max(on.lamp.z, 0.15);
}

// How squarely the lamp meets a side that stands out of a wall and faces this way on it, against how it meets the wall.
fn lamp_on_side(faces: vec2f, on: OnWall) -> f32 {
  return saturate(dot(faces, on.lamp.xy) / max(on.lamp.z, 0.15));
}

// How much of a pixel lies in a rectangle. The pixel lies so far off its middle.
fn in_box(off: vec2f, half: vec2f, pixel: vec2f) -> f32 {
  return band(off.x, -half.x, half.x, pixel.x) * band(off.y, -half.y, half.y, pixel.y);
}

// How much of a pixel lies where a rectangle passes that moves so far along a straight line. The pixel lies so far off the
// middle that it starts from.
fn passed(off: vec2f, half: vec2f, moves: vec2f, pixel: vec2f) -> f32 {
  let low = min(moves, vec2f(0)) - half;
  let high = max(moves, vec2f(0)) + half;
  let across = vec2f(-moves.y, moves.x) / max(length(moves), 0.00001);
  let reach = dot(abs(across), half);
  let sides = min(band(off.x, low.x, high.x, pixel.x), band(off.y, low.y, high.y, pixel.y));
  return min(sides, band(dot(off, across), -reach, reach, max(dot(abs(across), pixel), 0.00001)));
}

// Past the edges of something the eye meets a level side of it or an upright one, and the two part along a slanted line.
// This is how much of a pixel lies on the level side. `past` is how far it lies past the edges, along the wall and up it,
// and less than 0 inside of them.
fn on_level(past: vec2f, on: OnWall) -> f32 {
  let ways = abs(on.behind);
  return saturate((past.y * ways.x - past.x * ways.y) / max(dot(ways.yx, on.pixel), 0.00001) + 0.5);
}

// Something with square corners that stands out of a wall: its middle and half of its size on the wall, and how far it
// comes out, in metres.
struct Block {
  middle: vec2f,
  half: vec2f,
  out: f32,
}

// How much of the lamp a block takes from a flat part of the wall that lies so deep behind its face.
fn shade_of(block: Block, at: vec2f, deep: f32, on: OnWall) -> f32 {
  let way = way_to_lamp(on);
  return passed(at + deep * way - block.middle, block.half, -block.out * way, on.pixel + 0.01 * block.out);
}

fn shaded_by(wall: Painted, at: vec2f, block: Block, much: f32, on: OnWall) -> Painted {
  var shaded = wall;
  shaded.lamp *= 1 - much * shade_of(block, at, 0, on);
  return shaded;
}

// Sets a block on a wall, with its front, the upper side that the eye looks down on, one end, and lines round it.
fn with_block(wall: Painted, at: vec2f, block: Block, colour: vec3f, much: f32, on: OnWall) -> Painted {
  let moves = -block.out * on.behind;
  let off = at - block.middle;
  let round = passed(off, block.half + on.pen, moves, on.pixel);
  if round * much == 0 { return wall; }
  let all = passed(off, block.half, moves, on.pixel);
  let front = in_box(off - moves, block.half, on.pixel);
  let level = on_level(abs(off - moves) - block.half, on);
  let end = lamp_on_side(vec2f(sign(on.behind.x), 0), on);
  let lamp = mix(mix(end, lamp_on_side(vec2f(0, 1), on), level), 1, front / max(all, 0.001));

  var drawn = covered_by(wall, vec3f(0), much * (round - all) * line_at_an_edge(block.out, on.pen) * on.inked);
  drawn = Painted(
    mix(drawn.colour, colour, much * all),
    drawn.glass * (1 - much * all),
    drawn.gives * (1 - much * all),
    mix(drawn.open, 1, much * all),
    mix(drawn.lamp, lamp, much * all),
  );
  // Where two of its sides meet there is a finer line, once the block is large enough for one.
  let fold = front - in_box(off - moves, block.half - on.pen, on.pixel);
  let room = smoothstep(3, 9, min(block.half.y, block.out) / on.pen);
  drawn.colour *= 1 - 0.5 * much * fold * room * on.inked;
  return drawn;
}

// What the eye meets on its way through an opening: its lower side, one of its upright sides, or whatever closes it.
struct Niche {
  through: f32,
  floor: f32,
  side: f32,
}

// `off` is how far from the middle of the opening the eye goes in, and `deep` how far it is to the back, in metres.
fn niche(off: vec2f, half: vec2f, deep: f32, on: OnWall) -> Niche {
  let enters = in_box(off, half, on.pixel);
  let back = off - deep * on.behind;
  let through = min(in_box(back, half, on.pixel), enters);
  let level = on_level(abs(back) - half, on);
  return Niche(through, (enters - through) * level, (enters - through) * (1 - level));
}

// How wide the frame of a window is, and that of each sash in it, in metres.
const FRAME = 0.055;
const SASH = 0.045;

// The window of a wall as `with_windows` has it, in the same place. It lies in a niche, and has a frame and two sashes of
// which the upper one stands before the lower one.
fn with_deep_windows(wall: Painted, on: OnWall, window: Window, trim: vec3f, pane: vec3f, who: u32) -> Painted {
  let is_one = has_floors(on) * step(1 - window.often, on.chance.z);
  if is_one == 0 { return wall; }
  let half = (window.ends - window.begins) / 2 * on.cell;
  let off = on.here - middle_of(window, on);
  let hood = hood_of(window, on);
  let has_hood = step(0.001, hood.out);
  let walled = shaded_by(wall, on.here, hood, has_hood, on);
  let round = in_box(off, half + on.pen, on.pixel);
  if round == 0 { return walled; }

  // The eye goes through the opening to the frame, through that to the sashes, and through their lights to the panes.
  let to_frame = 0.4 * window.deep;
  let to_sash = select(0.92, 0.74, off.y - 0.74 * window.deep * on.behind.y > 0) * window.deep;
  let wall_side = niche(off, half, to_frame, on);
  let at_frame = off - to_frame * on.behind;
  let in_frame = niche(at_frame, half - FRAME, to_sash - to_frame, on);
  let at_sash = off - to_sash * on.behind;
  let bars = select(vec2f(-1), vec2f(0.16, 0.5) * window.bars, window.bars > vec2f(0));
  let light = half - FRAME - SASH;
  let lights = min(in_lights(at_sash, bars, light, on.pixel), in_frame.through);

  let hole = in_box(off, half, on.pixel);
  let frame = frame_of(on);
  let framed = wall_side.through - in_frame.through - in_frame.floor - in_frame.side;
  let seen = in_pane(off - window.deep * on.behind, half - FRAME, pane, on);

  let way = way_to_lamp(on);
  let lit = vec3f(to_frame, to_sash, window.deep);
  var reaches: vec3f;
  for (var next = 0u; next < 3; next += 1) {
    let at = off + lit[next] * (way - on.behind);
    reaches[next] = in_box(at, half, on.pixel + 0.01 * lit[next]) * (1 - has_hood * shade_of(hood, on.here - lit[next] * on.behind, lit[next], on));
  }
  let from_side = lamp_on_side(vec2f(sign(on.behind.x), 0), on);
  let from_above = lamp_on_side(vec2f(0, 1), on);

  var result = walled;
  result.colour = walled.colour * (1 - hole + 0.9 * wall_side.side)
    + mix(walled.colour, trim, 0.6) * wall_side.floor
    + frame * (framed + 0.96 * (in_frame.floor + in_frame.side + in_frame.through - lights))
    + seen.colour * lights;
  result.lamp = walled.lamp * (1 - hole)
    + from_side * wall_side.side + from_above * reaches.x * wall_side.floor
    + reaches.x * framed + from_above * reaches.y * in_frame.floor + from_side * in_frame.side
    + reaches.y * (in_frame.through - lights) + reaches.z * lights;
  result.glass = walled.glass * (1 - hole) + seen.glass * lights;
  result.gives = walled.gives * (1 - hole) + lamplight(on, who) * lights * (0.75 + 0.5 * seen.open);
  result.open = mix(walled.open, 0.6, hole);
  // A line round the opening, and finer ones round the lights.
  let rims = lights - min(in_lights(at_sash, bars + on.pen, light - on.pen, on.pixel), lights);
  let line = (round - hole) * line_at_an_edge(window.deep, on.pen) + rims * line_at_an_edge(0.05, on.pen);
  return covered_by(result, vec3f(0), line * on.inked);
}

// How much of a pixel lies on the four lights of a window, between the bars and the frame of the sashes.
fn in_lights(off: vec2f, bars: vec2f, half: vec2f, pixel: vec2f) -> f32 {
  let aside = abs(off);
  return band(aside.x, bars.x, half.x, pixel.x) * band(aside.y, bars.y, half.y, pixel.y);
}

// The middle of the window of this bay, from the middle of the foot of the bay, in metres.
fn middle_of(window: Window, on: OnWall) -> vec2f {
  return ((window.begins + window.ends) / 2 - vec2f(0.5, 0)) * on.cell;
}

// What is seen in a pane: the sky in two streaks aslant, and behind the glass a blind or a pair of curtains. The last
// number says how much of it a blind hides.
fn in_pane(off: vec2f, half: vec2f, pane: vec3f, on: OnWall) -> Painted {
  let streak = sky_in_pane(off, 2.2 * half.x, on.chance.x, on.pixel.x);
  // What hangs in the room lies a little behind the pane.
  let inside = off - 0.06 * on.behind;
  let hangs = mix(half.y, -half.y, 0.15 + 0.75 * on.chance.y);
  let blind = band(inside.y, hangs, half.y + 1, on.pixel.y) * step(0.52, on.chance.x);
  let slats = 1 - 0.2 * stripe(inside.y / 0.05, 0, 0.4, on.pixel.y / 0.05);
  let drawn_back = half.x * (0.52 + 0.1 * inside.y / half.y);
  let curtain = band(abs(inside.x), drawn_back, half.x + 1, on.pixel.x) * step(on.chance.x, 0.24);
  let folds = 0.86 + 0.16 * sin(95 * inside.x) * (1 - smoothstep(0.006, 0.02, on.pixel.x));
  let cloth = mix(vec3f(0.5, 0.46, 0.4), vec3f(0.36, 0.2, 0.14), step(0.6, on.chance.y)) * folds;

  var colour = mix(pane * (0.6 + 0.9 * on.chance.y), BRIGHT_SKY, 0.85 * streak);
  colour = mix(colour, BLIND * (0.7 + 0.5 * on.chance.y) * slats, 0.8 * blind);
  colour = mix(colour, cloth, 0.8 * curtain);
  let glass = 0.95 * (1 - 0.45 * streak) * (1 - 0.75 * blind) * (1 - 0.75 * curtain);
  return Painted(colour, glass, vec3f(0), blind, 1);
}

// The sky in a pane: two streaks aslant, which come again after so many metres.
fn sky_in_pane(off: vec2f, every: f32, chance: f32, pixel: f32) -> f32 {
  let slant = fract((off.x + 0.8 * off.y) / every + 3 * chance);
  let soft = max(2.2 * pixel / every, 0.01);
  return smoothstep(0.18, 0.18 + soft, slant) * (1 - smoothstep(0.36, 0.36 + soft, slant))
    + smoothstep(0.43, 0.43 + soft, slant) * (1 - smoothstep(0.49, 0.49 + soft, slant));
}

// The stone that stands out over a window, and the sill under it.
fn hood_of(window: Window, on: OnWall) -> Block {
  let half = (window.ends - window.begins) / 2 * on.cell;
  let middle = middle_of(window, on);
  return Block(middle + vec2f(0, half.y + 0.27), vec2f(half.x + 0.2, 0.035), window.hood);
}

fn sill_of(window: Window, on: OnWall) -> Block {
  let half = (window.ends - window.begins) / 2 * on.cell;
  let middle = middle_of(window, on);
  return Block(middle - vec2f(0, half.y + 0.06), vec2f(half.x + 0.12, 0.06), 0.09);
}

// The same stones as `with_lintels` lays: one across over the window, with a hood on it that two short ones carry, and a
// sill under it.
fn with_stones(wall: Painted, on: OnWall, window: Window, stone: vec3f) -> Painted {
  let is_one = has_floors(on) * step(1 - window.often, on.chance.z);
  if is_one == 0 { return wall; }
  let half = (window.ends - window.begins) / 2 * on.cell;
  let middle = middle_of(window, on);
  let colour = stone_there(stone, on);
  let sill = sill_of(window, on);
  var result = shaded_by(wall, on.here, sill, is_one, on);
  let over = middle + vec2f(0, half.y + 0.12);
  result = with_block(result, on.here, Block(over, vec2f(half.x + 0.12, 0.12), 0.03), colour, is_one, on);
  if window.hood > 0 {
    for (var side = -1.0; side < 2; side += 2) {
      let foot = Block(over + vec2f(side * (half.x + 0.1), 0.02), vec2f(0.045, 0.1), 0.7 * window.hood);
      result = with_block(result, on.here, foot, colour * 0.97, is_one, on);
    }
    result = with_block(result, on.here, hood_of(window, on), colour * 1.04, is_one, on);
  }
  return with_block(result, on.here, sill, colour, is_one, on);
}

// Stone close by: stains where rain runs down, and grains that are lit like small hills.
fn stone_there(stone: vec3f, on: OnWall) -> vec3f {
  let pixel = max(on.pixel.x, on.pixel.y);
  let stains = hills(vec3f(on.at * vec2f(2.4, 0.5), 3), pixel).w;
  let near = 1 - smoothstep(0.0015, 0.005, pixel);
  if near == 0 { return stone * (1 + 0.13 * stains); }
  let grains = hills_aslant(on.at / vec2f(0.05, 0.02), 9, pixel / 0.02);
  let fine = hills_aslant(on.at / 0.0035, 15, pixel / 0.0035);
  let lit = dot(0.05 * grains.xy + 0.08 * fine.xy, -on.lamp.xy);
  return stone * (1 + 0.13 * stains + near * (0.1 * grains.w + 0.11 * fine.w + lit));
}

// The ledge that closes a front, in the place that `with_ledge` has: a lid, a moulding under it, a flat band, and small
// blocks on it that seem to carry them.
fn with_deep_ledge(wall: Painted, on: OnWall, stone: vec3f) -> Painted {
  let high = on.walls.y - on.floors.y;
  if on.at.y < on.floors.y - 1.2 { return wall; }
  // Counted from the middle of the front, at its top.
  let at = on.at - vec2f(on.edge / 2, on.walls.y);
  let half = on.edge / 2;
  let lid = Block(vec2f(0, -0.07), vec2f(half, 0.07), 0.36);
  let flat = Block(vec2f(0, -high / 2), vec2f(half, high / 2), 0.05);
  let moulding = Block(vec2f(0, -0.19), vec2f(half, 0.05), 0.27);
  let colour = stone_there(stone * mix(0.95, 1.1, on.own.z), on);
  var result = shaded_by(with_block(shaded_by(wall, at, flat, 1, on), at, flat, colour * 0.94, 1, on), at, lid, 1, on);
  // The blocks stand as far apart as from further off. A pixel belongs to the one whose picture lies nearest.
  let one = Block(vec2f(0.246, -0.24 - 0.24 * high), vec2f(0.075, 0.24 * high), 0.2);
  let shaded = vec2f(from_nearest(on.at.x - one.middle.x, 0.6, one.out * way_to_lamp(on).x) + one.middle.x, at.y);
  let nearest = vec2f(from_nearest(on.at.x - one.middle.x, 0.6, one.out * on.behind.x) + one.middle.x, at.y);
  result = with_block(shaded_by(result, shaded, one, 1, on), nearest, one, colour, 1, on);
  result = with_block(result, at, moulding, colour * 1.02, 1, on);
  return with_block(result, at, lid, colour * 1.05, 1, on);
}

// How far a spot lies from the nearest of many like things that stand in a row, so far apart. What is seen of each, or its
// shade, reaches so much further back than the thing itself.
fn from_nearest(at: f32, every: f32, reaches: f32) -> f32 {
  return at - every * round((at + reaches / 2) / every);
}

// Two forms of one wall, laid over each other while one takes over from the other.
fn mixed(far: Painted, close: Painted, share: f32) -> Painted {
  return Painted(
    mix(far.colour, close.colour, share),
    mix(far.glass, close.glass, share),
    mix(far.gives, close.gives, share),
    mix(far.open, close.open, share),
    mix(far.lamp, close.lamp, share),
  );
}
