// What stands on a level roof, for somebody who stands close: pipes and vents, windows over a stair, hatches, and boxes that
// cool the rooms below. Then the grains of its gravel.
//
// As on a wall close by, none of it is a shape of its own. A level roof is a wall that lies on its back, so the same blocks
// stand on it, and each pixel finds out what the eye meets first.

// A level roof as a wall: along it, across it, and straight up out of it.
fn on_its_back(on: OnRoof) -> OnWall {
  var wall: OnWall;
  wall.at = on.at;
  wall.pixel = on.pixel;
  wall.behind = on.behind;
  wall.lamp = on.lamp;
  wall.pen = on.pen;
  wall.inked = on.inked;
  return wall;
}

// Each thing has a place of so many metres along and across, and six of ten places have one.
const PLACE = vec2f(3.7, 3.2);
const OFTEN_ON_ROOFS = 0.62;

fn with_things(roof: Painted, on: OnRoof, is_gravel: bool) -> Painted {
  if !CLOSE || !on.is_level { return roof; }
  let flat = on_its_back(on);
  // These things are wide and stand on an empty roof, so they come out more slowly than the depth of a wall.
  let close = 1 - smoothstep(0.02, 0.07, max(on.pixel.x, on.pixel.y));
  if close == 0 { return roof; }
  var result = with_grains(roof, on, is_gravel);
  let place = vec2i(floor(on.at / PLACE));
  let one = strewn(vec3i(place, on.seed + 71));
  if one.x > OFTEN_ON_ROOFS { return mixed(roof, result, close); }
  let moved = strewn(vec3i(place, on.seed + 72));
  let middle = (vec2f(place) + 0.5) * PLACE + vec2f(1, 0.7) * (moved.xy - 0.5);
  // Nothing stands so near to a rim that it would reach over it.
  if on.rim > 0 && least_of(from_rims(middle, on)) < 1.3 { return mixed(roof, result, close); }
  let at = on.at - middle;
  let iron = mix(vec3f(0.09, 0.088, 0.085), vec3f(0.34, 0.34, 0.33), step(0.45, moved.z));
  let sort = one.x / OFTEN_ON_ROOFS;
  if sort < 0.34 {
    result = with_pipe(result, at, iron, flat);
  } else if sort < 0.6 {
    result = with_vent(result, at, iron, flat);
  } else if sort < 0.76 {
    result = with_roof_window(result, at, one, flat);
  } else if sort < 0.86 {
    result = with_hatch(result, at, on.walls, flat);
  } else {
    result = with_cooler(result, at, one, flat);
  }
  return mixed(roof, result, close);
}

// Something that hangs over the roof between two heights, as a lid does, with the shade that it throws.
fn with_lid(roof: Painted, at: vec2f, half: vec2f, begins: f32, thick: f32, colour: vec3f, on: OnWall) -> Painted {
  let lid = Block(vec2f(0), half, thick);
  var shaded = roof;
  shaded.lamp *= 1 - shade_of(lid, at, begins, on);
  return with_block(shaded, at + begins * on.behind, lid, colour, 1, on);
}

fn with_standing(roof: Painted, at: vec2f, half: vec2f, high: f32, colour: vec3f, on: OnWall) -> Painted {
  let block = Block(vec2f(0), half, high);
  return with_block(shaded_by(roof, at, block, 1, on), at, block, colour, 1, on);
}

fn with_pipe(roof: Painted, at: vec2f, iron: vec3f, on: OnWall) -> Painted {
  // A collar of lead keeps the rain out where it comes through the roof.
  let foot = with_standing(roof, at, vec2f(0.15), 0.04, vec3f(0.24, 0.245, 0.25), on);
  return with_standing(foot, at, vec2f(0.055), 0.55, iron, on);
}

fn with_vent(roof: Painted, at: vec2f, iron: vec3f, on: OnWall) -> Painted {
  let foot = with_standing(roof, at, vec2f(0.17), 0.36, iron, on);
  return with_lid(foot, at, vec2f(0.27), 0.38, 0.05, iron * 1.15, on);
}

// A window over a stair: a low frame, and panes in it that shine at night.
fn with_roof_window(roof: Painted, at: vec2f, chance: vec3f, on: OnWall) -> Painted {
  let half = vec2f(0.55, 0.85);
  let high = 0.3;
  var result = with_standing(roof, at, half, high, vec3f(0.3, 0.3, 0.29), on);
  let top = at + high * on.behind;
  let panes = in_box(top, half - 0.07, on.pixel) * (1 - band(top.x, -0.025, 0.025, on.pixel.x))
    * (1 - stripe((top.y + half.y) / 0.57, 0, 0.07, on.pixel.y / 0.57));
  result.colour = mix(result.colour, vec3f(0.035, 0.045, 0.05), panes);
  result.glass = max(result.glass, 0.85 * panes);
  result.gives += vec3f(1, 0.82, 0.56) * 0.55 * panes * step(0.4, chance.y);
  return result;
}

fn with_hatch(roof: Painted, at: vec2f, walls: vec3f, on: OnWall) -> Painted {
  let foot = with_standing(roof, at, vec2f(0.42, 0.5), 0.26, mix(walls, vec3f(0.25), 0.4), on);
  return with_lid(foot, at, vec2f(0.47, 0.55), 0.26, 0.05, vec3f(0.22, 0.225, 0.23), on);
}

// A box that cools the rooms below: slits in its sides, and one or two fans under a grid on its top.
fn with_cooler(roof: Painted, at: vec2f, chance: vec3f, on: OnWall) -> Painted {
  let many = select(1.0, 2.0, chance.z > 0.55);
  let half = vec2f(0.44 * many + 0.05, 0.46);
  let high = 0.62;
  let metal = mix(vec3f(0.29, 0.295, 0.29), vec3f(0.41, 0.4, 0.375), chance.y);
  let slits = stripe(at.y / 0.07, 0, 0.42, on.pixel.y / 0.07) * (1 - lost(on.pixel.y / 0.07));
  var result = with_standing(roof, at, half, high, metal * (1 - 0.3 * slits), on);
  let top = at + high * on.behind;
  let on_top = in_box(top, half, on.pixel);
  if on_top == 0 { return result; }
  // The top is one even sheet, and a fan turns under each round hole in it.
  let spot = vec2f(select(top.x, abs(top.x) - 0.44, many > 1), top.y);
  let far = length(spot);
  let pixel = max(on.pixel.x, on.pixel.y);
  let hole = saturate((0.36 - far) / pixel + 0.5);
  let hub = saturate((0.09 - far) / pixel + 0.5);
  let rings = stripe(far / 0.06, 0, 0.2, pixel / 0.06);
  let round_it = atan2(spot.y, spot.x) / TURN + chance.x * 7;
  let blades = stripe(5 * round_it, 0, 0.6, 5 * pixel / (TURN * max(far, 0.05)));
  let inside = mix(vec3f(0.03), vec3f(0.12, 0.12, 0.125), blades);
  var lid = mix(metal * 1.08, mix(inside, metal, max(0.75 * rings, hub)), hole);
  let edge = saturate(1 - abs(far - 0.36) / (0.8 * on.pen + 0.5 * pixel));
  lid *= 1 - 0.6 * edge * on.inked;
  result.colour = mix(result.colour, lid, on_top);
  return result;
}
const TURN = 6.2831853;

// What a level roof is made of close by, lit like small hills: gravel, or the sand on a sheet of felt.
fn with_grains(roof: Painted, on: OnRoof, is_gravel: bool) -> Painted {
  // Each house has stones of its own.
  let own = 6 * vec2f(vec2i(on.seed & 0xff, (on.seed >> 8) & 0xff));
  let here = CloseUp(own, on.at, max(on.pixel.x, on.pixel.y));
  var result = roof;
  if is_gravel { result.colour *= loose_stones(here, 0.024); } else { result.colour *= worn_stone(here); }
  let near = seen_as(0.03, here);
  if near == 0 { return result; }
  let stones = hills_aslant(on.at / 0.03, 5, here.pixel / 0.03);
  result.colour *= 1 + near * 0.08 * dot(stones.xy, -on.lamp.xy);
  return result;
}
