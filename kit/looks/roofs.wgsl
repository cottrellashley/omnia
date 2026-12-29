// What a roof is like at a spot of it: one function for each sort in roofs.ts, and what stands on a flat one.

// A spot of a roof, and what is known of the roof there. Lengths are in metres.
struct OnRoof {
  // Along the longest side of the building and across it. On a slope: along its foot, and up on it.
  at: vec2f,
  pixel: vec2f,
  // The colour of the roof, and that of the walls under it.
  colour: vec3f,
  walls: vec3f,
  // A number by chance that the building has, and three shares.
  seed: i32,
  own: vec3f,
  // Whether it lies level. What stands on such a roof is told only to somebody who is close, and for that the rest is asked:
  // what lies one metre under the roof is seen so far along it and across it.
  is_level: bool,
  behind: vec2f,
  // The way to the lamp: along the roof, across it, and up out of it.
  lamp: vec3f,
  // How deep the roof lies inside a low rim, in metres, or 0. Then the sides of the face where that rim stands, one in each
  // row: the way into the roof from there, along it and across it, and how far along that way the side lies.
  rim: f32,
  sides: mat3x4f,
  // How wide a line of the pen is there, in metres, and how much of the picture is ink and colour, from 0 to 1.
  pen: f32,
  inked: f32,
}

// A roof without anything on it: the wash of its colour, a little uneven, with stains that rain has left.
fn bare_roof(on: OnRoof) -> Painted {
  let at = vec3f(on.at, f32(on.seed & 0xff) * 3.7);
  let pixel = max(on.pixel.x, on.pixel.y);
  let patches = hills(at / 17, pixel / 17).w;
  let stains = hills(at / 5 + 40, pixel / 5).w;
  let colour = on.colour * (1 + 0.12 * patches) * (1 - 0.2 * smoothstep(0.15, 0.6, stains)) * (1 + 0.12 * smoothstep(0.1, 0.6, -stains));
  return Painted(colour, 0, vec3f(0), 1, 1);
}

fn plain_roof(on: OnRoof) -> Painted {
  return with_things(bare_roof(on), on, false);
}

// Strips of felt under gravel: their seams, a tone for each of them, and a few patches of another age.
fn gravel_roof(on: OnRoof) -> Painted {
  var roof = bare_roof(on);
  let wide = on.pixel / STRIP;
  let strip = floor(on.at.x / STRIP.x);
  let shifted = on.at.y / STRIP.y + strewn(vec3i(i32(strip), on.seed, 3)).x;
  let tone = strewn(vec3i(i32(strip), i32(floor(shifted)), on.seed)).x;
  roof.colour *= mix(0.92 + 0.16 * tone, 1, lost(wide.x));
  let seams = stripe(on.at.x / STRIP.x, 0, 0.05, wide.x) + 0.6 * stripe(shifted, 0, 0.012, wide.y);
  roof.colour *= 1 - 0.2 * seams * (1 - lost(wide.x));

  let place = on.at / PATCH;
  let chance = strewn(vec3i(vec2i(floor(place)), on.seed + 11));
  let sides = 0.1 + 0.75 * chance.yz;
  let patch_ = stripe(place.x, 0.1, max(sides.x, 0.1), on.pixel.x / PATCH.x) * stripe(place.y, 0.1, max(sides.y, 0.1), on.pixel.y / PATCH.y);
  let grey = dot(roof.colour, vec3f(0.3, 0.55, 0.15));
  let other = mix(roof.colour * 0.62, vec3f(1.4 * grey + 0.03), step(0.9, chance.x));
  let is_one = step(0.78, chance.x) * (1 - lost(on.pixel.x / PATCH.x));
  roof.colour = mix(roof.colour, other, 0.5 * patch_ * is_one);
  return with_things(roof, on, true);
}
// How wide a strip of felt is, how long, and how far one patch lies from the next at most, in metres.
const STRIP = vec2f(1.9, 9);
const PATCH = vec2f(7, 5);

// Rows of tiles, each over the one below it and set half a tile aside, with moss here and there.
fn tiles_roof(on: OnRoof) -> Painted {
  var roof = in_rows(on, vec2f(0.3, 0.34), 0.34);
  // The rolls run down the slope. Each has a bright lip and a hollow on the side away from the light.
  let wide = on.pixel.x / 0.3;
  let along = on.at.x / 0.3;
  let round = (1 - lost(wide)) * sin(6.2831853 * along);
  roof.lamp *= 1 - 0.68 * max(0, -round * on.lamp.x);
  roof.colour *= 1 + 0.23 * round * on.lamp.x - 0.32 * stripe(along, 0, 0.08, wide);
  return roof;
}

fn shingles_roof(on: OnRoof) -> Painted {
  return in_rows(on, vec2f(0.24, 0.2), 0.24);
}

// The cap covers the joint between slopes, with a narrow strip in its shade. The same height gives a continuous
// line along a roof even where a face is split across several triangles.
fn capped_roof(roof: Painted, on: OnRoof, down: f32) -> Painted {
  let pixel = on.pixel.y;
  let visible = 1 - smoothstep(0.18, 0.58, pixel);
  let cap = band(down, -0.15, 0.15, pixel);
  let lip = band(down, 0.15, 0.23, pixel);
  let edge = stripe(abs(on.at.x) / 0.38, 0, 0.07, on.pixel.x / 0.38);
  let colour = on.colour * (1.25 - 0.35 * edge);
  var result = covered_by(roof, colour, cap * visible);
  result.colour *= 1 - 0.48 * lip * visible;
  return result;
}

fn in_rows(on: OnRoof, piece: vec2f, deep: f32) -> Painted {
  var roof = bare_roof(on);
  let wide = on.pixel / piece;
  let row = floor(on.at.y / piece.y);
  let along = on.at.x / piece.x + 0.5 * (row % 2);
  let tone = strewn(vec3i(i32(floor(along)), i32(row), on.seed)).x;
  let edges = stripe(on.at.y / piece.y, 0, 0.2, wide.y) + 0.5 * stripe(along, 0, 0.07, wide.x);
  // Rows far apart are seen from further off than the single tiles in them.
  roof.colour *= mix(0.75 + 0.5 * tone, 1, lost(max(wide.x, wide.y)));
  roof.colour *= 1 - deep * edges;
  let lip = stripe(on.at.y / piece.y, 0.2, 0.29, wide.y);
  roof.colour *= 1 + 0.25 * lip;
  let moss = smoothstep(0.2, 0.7, hills(vec3f(on.at, f32(on.seed & 0xff)) / 9, max(on.pixel.x, on.pixel.y) / 9).w);
  roof.colour = mix(roof.colour, roof.colour * vec3f(0.8, 0.88, 0.7), 0.4 * moss);
  return roof;
}

// Sheets of metal that run down the slope, with a rib where two of them meet.
fn metal_roof(on: OnRoof) -> Painted {
  var roof = bare_roof(on);
  let wide = on.pixel.x / 0.55;
  roof.colour *= 0.96 + 0.3 * stripe(on.at.x / 0.55, 0, 0.09, wide) - 0.2 * stripe(on.at.x / 0.55, 0.09, 0.18, wide);
  let sheet = i32(floor(on.at.x / 0.55));
  let own = strewn(vec3i(sheet, on.seed, 82));
  let joint = stripe(on.at.y / 2.4 + 0.5 * step(0.5, own.y), 0, 0.016, on.pixel.y / 2.4);
  roof.colour *= 1 + ((own.x - 0.5) * 0.26 - 0.52 * joint) * (1 - lost(wide));
  return roof;
}

// Ventilation grilles over the machinery on a block of flats. The distances to opposite sides of a rectangular lid
// give a local frame even when several machines share one roof. Leave a border of folded metal all round.
fn vented_lid(lid: Painted, edges: vec4f) -> Painted {
  let pixels = max(edges.xy + edges.zw, vec2f(1));
  let at = edges.xy / pixels;
  let wide = 1 / pixels;
  let near = smoothstep(4, 12, min(pixels.x, pixels.y));
  let well = in_box(at - 0.5, vec2f(0.39, 0.41), wide);
  let panels = stripe(at.y * 3, 0.03, 0.97, wide.y * 3);
  let grille = stripe(at.x * 17, 0, 0.29, wide.x * 17);
  let blades = mix(vec3f(0.036, 0.042, 0.048), lid.colour * 0.93, grille);
  return covered_by(lid, blades, near * well * panels);
}

fn grass_roof(on: OnRoof) -> Painted {
  var roof = bare_roof(on);
  let at = vec3f(on.at, f32(on.seed & 0xff));
  let pixel = max(on.pixel.x, on.pixel.y);
  roof.colour *= (1 + 0.24 * hills(at / 6, pixel / 6).w) * (1 + 0.2 * hills(at / 1.1, pixel / 1.1).w);
  return roof;
}

// Straw, combed downward.
fn thatch_roof(on: OnRoof) -> Painted {
  var roof = bare_roof(on);
  roof.colour *= 1 + 0.22 * hills(vec3f(on.at * vec2f(7, 0.8), 1), 0.8 * max(on.pixel.x * 7, on.pixel.y)).w;
  return roof;
}

// Panes in a frame, with the light of the room below at night.
fn glass_roof(on: OnRoof) -> Painted {
  let wide = on.pixel / 1.6;
  let pane = stripe(on.at.x / 1.6, 0.07, 1, wide.x) * stripe(on.at.y / 1.6, 0.07, 1, wide.y);
  let colour = mix(vec3f(0.42), on.colour * 0.5, pane);
  return Painted(colour, 0.9 * pane, vec3f(1, 0.85, 0.6) * 0.45 * pane, 1, 1);
}

// The rim round a flat roof is closed with stone or metal, in long pieces.
fn rim_of(on: OnRoof) -> Painted {
  let stone = mix(on.walls * 0.95, vec3f(0.36, 0.35, 0.33), 0.35 + 0.4 * on.own.x);
  let joints = stripe(on.at.x / 1.2, 0, 0.03, on.pixel.x / 1.2) * (1 - lost(on.pixel.x / 1.2));
  return Painted(stone * (1 - 0.3 * joints), 0, vec3f(0), 1, 1);
}

// The houses of lifts and the machines on a roof. Most are of pale metal, and some are walled like the house. The sides
// have slits for the air, and the lid is a little lighter.
fn unit_of(on: OnRoof, is_lid: bool) -> Painted {
  let is_walled = on.own.z > 0.72;
  let metal = mix(vec3f(0.17, 0.175, 0.175), vec3f(0.36, 0.355, 0.335), on.own.y);
  let colour = select(metal, mix(on.walls, vec3f(0.3), 0.12), is_walled);
  if is_lid {
    // A lid lies a little over the sides, and its edge is folded down.
    return Painted(colour * 1.08, 0, vec3f(0), 1, 1);
  }
  let slits = stripe(on.at.y / 0.24, 0, 0.42, on.pixel.y / 0.24) * stripe(on.at.x / 1.1, 0.1, 0.9, on.pixel.x / 1.1);
  return Painted(colour * (1 - select(0.24 * slits, 0, is_walled)), 0, vec3f(0), 1, 1);
}

// A water tank: staves of wood in iron hoops, under a lid that comes to a point, on dark legs.
fn tank_of(on: OnRoof, is_lid: bool, is_leg: bool) -> Painted {
  if is_leg { return Painted(vec3f(0.07, 0.065, 0.065), 0, vec3f(0), 1, 1); }
  let wood = mix(vec3f(0.2, 0.135, 0.088), vec3f(0.27, 0.2, 0.14), on.own.x);
  if is_lid { return Painted(wood * vec3f(0.72, 0.76, 0.84), 0, vec3f(0), 1, 1); }
  let staves = stripe(on.at.x / 0.2, 0, 0.14, on.pixel.x / 0.2);
  let hoops = stripe(on.at.y / 0.7, 0, 0.09, on.pixel.y / 0.7);
  let tone = 0.9 + 0.2 * mix(strewn(vec3i(i32(floor(on.at.x / 0.2)), on.seed, 1)).x, 0.5, lost(on.pixel.x / 0.2));
  return Painted(wood * tone * (1 - 0.3 * staves) * (1 - 0.55 * hoops), 0, vec3f(0), 1, 1);
}
