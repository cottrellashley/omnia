// Glass that a diatom has built: a wall full of chambers, and the plate with fine holes that closes them.
//
// The solid that carries one of these looks is only the room that the glass stands in. The line of sight goes on through that
// room until it comes to glass. Where it comes to none, one sees what lies behind everything. So a few flat sides hold a
// whole wall with all its chambers, and each hole in it goes through.
//
// All of this is told in thousandths of a millimetre. The recipe says how long one of them is, in the field `wide`.

// From the middle of one chamber to the middle of the next, and how thick the wall is between them.
const CHAMBERS = 2.06;
const CHAMBER_WALL = 0.21;
// Half of how high the whole wall is, and how thick its roof and its floor are. The roof is the side that the sea washes.
const SHELL_HALF = 1.25;
const SHELL_ROOF = 0.32;
const SHELL_FLOOR = 0.42;
// The radius of the large hole in the floor of each chamber, and of the small ones in its roof, which lie so far apart.
const BIG_HOLE = 0.42;
const SMALL_HOLE = 0.13;
const SMALL_HOLES = 0.36;
// The front is cut off along this line, and leans back a little, so that light falls on it.
const SHELL_FRONT = vec4f(0, -0.8746, 0.4848, 3.02);

// The greater of two distances, with a round edge where they meet.
fn round_most(one: f32, other: f32, round: f32) -> f32 {
  let near = max(round - abs(one - other), 0.0) / round;
  return max(one, other) + near * near * round * 0.25;
}

// The middle of the chamber that a place lies in. The chambers have six sides, and stand like the cells of a comb.
fn chamber_of(at: vec2f) -> vec2f {
  let frame = CHAMBERS * vec2f(1, 1.7320508);
  let one = frame * round(at / frame);
  let other = frame * (floor(at / frame) + 0.5);
  return select(other, one, distance(at, one) < distance(at, other));
}

// Which chambers have broken off with this piece: 0 for one that has not, 1 for one that has lost its roof, and 2.
fn chamber_stands(middle: vec2f) -> f32 {
  let out = length((middle - vec2f(0.1, -2.6)) / vec2f(5.4, 5.7));
  if (out > 1 || middle.y < -4) { return 0; }
  return select(2.0, 1.0, middle.y < -1.5 && middle.x > 1.5);
}

// How far it is from a place to the glass of the wall. Inside of the glass it is less than nothing. `middle` is that of its chamber.
fn shell_far(at: vec3f, middle: vec2f, stands: f32) -> f32 {
  let aside = at.xy - middle;
  let far = length(aside);
  // The chamber itself.
  let side = abs(aside);
  let six = round_most(side.x, 0.5 * side.x + 0.8660254 * side.y, 0.34);
  let low = -SHELL_HALF + SHELL_FLOOR;
  let high = SHELL_HALF - SHELL_ROOF;
  let mid = (low + high) / 2;
  let chamber = round_most(six - (CHAMBERS - CHAMBER_WALL) / 2, abs(at.z - mid) - (high - low) / 2, 0.22);
  // The hole in its floor, and those in its roof.
  let below = max(far - BIG_HOLE, at.z - mid);
  let above = max(length(from_small_hole(aside)) - SMALL_HOLE, mid - at.z);
  let hollow = -round_most(round_most(-chamber, -below, 0.12), -above, 0.05);
  var glass = round_most(abs(at.z) - SHELL_HALF, -hollow, 0.05);
  // The hole in the floor has a lip.
  let lip = length(vec2f(far - BIG_HOLE - 0.13, at.z + SHELL_HALF)) - 0.12;
  glass = min(glass, lip);
  if (stands < 1.5) {
    // The roof has broken away, and the walls stand as high as they broke.
    let torn = 0.10 + 0.34 * waves(vec3f(at.xy * 1.1, 3.7)).x + 0.05 * waves(vec3f(at.xy * 7, 9.1)).x;
    glass = round_most(glass, (at.z - torn) * 0.8, 0.05);
  }
  return max(glass, dot(at, SHELL_FRONT.xyz) - SHELL_FRONT.w);
}

// The way from the middle of the nearest of nineteen small holes: one in the middle, six round it, and twelve round those.
fn from_small_hole(at: vec2f) -> vec2f {
  return from_flower(at, SMALL_HOLES, 2.0);
}

// The same for any flower of holes that stand so far apart, with so many rings round the one in the middle.
fn from_flower(at: vec2f, apart: f32, rings: f32) -> vec2f {
  let ring = clamp(round(length(at) / apart), 0.0, rings);
  if (ring < 0.5) { return at; }
  let step = TURN / (6 * ring);
  let angle = step * round(atan2(at.y, at.x) / step);
  return at - ring * apart * vec2f(cos(angle), sin(angle));
}

fn shell_at_all(at: vec3f) -> f32 {
  let middle = chamber_of(at.xy);
  let stands = chamber_stands(middle);
  if (stands < 0.5) { return max(to_next_chamber(at.xy - middle), 0.0) + 0.004; }
  return shell_far(at, middle, stands);
}

// How far it is from a place in a chamber to the nearest of its six borders.
fn to_next_chamber(aside: vec2f) -> f32 {
  let side = abs(aside);
  return CHAMBERS / 2 - max(side.x, 0.5 * side.x + 0.8660254 * side.y);
}

// The same along a line of sight.
fn along_to_next(aside: vec2f, way: vec2f) -> f32 {
  let out = vec3f(way.x, 0.5 * way.x + 0.8660254 * way.y, 0.5 * way.x - 0.8660254 * way.y);
  let here = vec3f(aside.x, 0.5 * aside.x + 0.8660254 * aside.y, 0.5 * aside.x - 0.8660254 * aside.y);
  let there = (CHAMBERS / 2 * sign(out) - here) / select(out, vec3f(1e-6), abs(out) < vec3f(1e-6));
  let least = select(vec3f(1e9), there, abs(out) > vec3f(1e-5));
  return max(min(least.x, min(least.y, least.z)), 0.0);
}

// How far along a line of sight the first glass lies, and how near to glass it came where it meets none, in pixels.
fn ahead_in_shell(start: vec3f, way: vec3f, far: f32, pixel: f32, steps: i32) -> vec2f {
  var gone = 0.0;
  var least = 1e9;
  for (var nth = 0; nth < steps; nth += 1) {
    let at = start + gone * way;
    let middle = chamber_of(at.xy);
    let stands = chamber_stands(middle);
    let border = along_to_next(at.xy - middle, way.xy) + 0.004;
    if (stands < 0.5) {
      gone += border;
    } else {
      let near = shell_far(at, middle, stands);
      if (near < max(0.0012, 0.5 * pixel)) { return vec2f(gone, 0); }
      least = min(least, near / pixel);
      gone += min(0.92 * near, border);
    }
    if (gone > far) { break; }
  }
  return vec2f(-1, least);
}

fn shell_faces(at: vec3f, small: f32) -> vec3f {
  let one = vec3f(1, -1, -1);
  let two = vec3f(-1, -1, 1);
  let three = vec3f(-1, 1, -1);
  let four = vec3f(1, 1, 1);
  return normalize(one * shell_at_all(at + small * one) + two * shell_at_all(at + small * two) + three * shell_at_all(at + small * three) + four * shell_at_all(at + small * four) + vec3f(1e-9));
}

// Nothing stands here. What shows is what lies behind everything. It is told as a glow. The rest has next to no colour, and turns
// away from the lamp, so that neither light nor shadow falls on it.
fn nothing_here(speck: Speck) -> Looked {
  let past = max(round_about(-speck.eye, speck.sight, 0.5), vec3f(1e-4));
  let away = normalize(speck.eye - (dot(speck.eye, speck.lamp) + 0.06) * speck.lamp);
  let wash = 0.012 * past / max(past.r, max(past.g, past.b));
  let lit = thrown(wash, 1, picture_way(turned(turn_of_piece, away)), picture_way(turned(turn_of_piece, speck.eye)), 0, 0.8);
  let left = max(past - lit, 0.2 * past);
  return Looked(wash, 1, away, max(left.r, max(left.g, left.b)) / 0.036, 0);
}

// How far a line of sight goes on through the room of a solid.
fn through_room(speck: Speck) -> f32 {
  let at = (speck.place - speck.middle) / speck.each;
  var far = 1e9;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    let toward = -dot(speck.eye, flat.xyz);
    if (toward > 1e-5) { far = min(far, (flat.w / speck.each - dot(at, flat.xyz)) / toward); }
  }
  return max(far, 0.0);
}

// Glass as thin as this throws back one colour more than another. Which one goes by how thick it is, and by how it stands to the
// eye. `full` is how much glass lies behind the place, from 0 to 1. Where there is much, it is full of light.
fn silica(speck: Speck, facing: vec3f, open: f32, lit: f32, full: f32, shift: f32) -> Looked {
  let straight = saturate(dot(facing, speck.eye));
  let rim = min(pow(1 - straight, 3.0), 0.62);
  // The colours wander a little on the beat, as they do on anything that thin when it sways.
  let film = 0.5 + 0.5 * cos(TURN * (1.1 * straight + shift + 0.07 * sin(TURN * (picture.beat + shift)) + vec3f(0.00, 0.30, 0.62)));
  let wash = speck.stuff.wash;
  // Clear glass over the dark is dark, and takes on the light and the colour of its own body where that is thick.
  var own = mix(wash * vec3f(0.22, 0.42, 0.50), wash, smoothstep(0.1, 1.0, full));
  own *= mix(vec3f(1), 0.55 + 0.9 * film, 0.48);
  own *= mix(0.25, 1.0, open) * mix(0.40, 1.0, lit);
  let glow = (0.03 + 0.12 * full + 0.55 * rim) * mix(0.30, 1.0, open);
  return Looked(clamp(own, vec3f(0.003), vec3f(0.98)), speck.stuff.rough, facing, glow, 0);
}

fn chambered(speck: Speck, plainly: Looked) -> Looked {
  let pixel = speck.pixel / speck.each;
  // A hair further in than the side of the solid, so that it is never open to which of two chambers the place belongs.
  let start = speck.place / speck.each - 0.005 * speck.facing;
  let way = -speck.eye;
  // Each chamber is a solid of its own, and the line of sight goes on through all of them.
  let room = 14.0;
  let hit = ahead_in_shell(start, way, room, pixel, 90);
  let gone = select(room, hit.x, hit.x >= 0);
  var look: Looked;
  if (hit.x < 0) { look = nothing_here(speck); } else { look = glass_of_wall(speck, start + hit.x * way, pixel); }
  // From close by one sees that each small hole is closed by a sieve, as thin as a skin.
  let shows = smoothstep(0.013, 0.007, pixel);
  let to_sieve = (SHELL_HALF - 0.05 - start.z) / select(way.z, -1e-6, abs(way.z) < 1e-6);
  if (shows <= 0 || to_sieve < 0 || to_sieve > gone) { return look; }
  let there = (start + to_sieve * way).xy;
  let middle = chamber_of(there);
  let hole = from_small_hole(there - middle);
  if (chamber_stands(middle) < 1.5 || length(hole) > SMALL_HOLE + 0.02) { return look; }
  let tiny = from_flower(hole, TINY_HOLES, 1.0);
  let soft = max(0.7 * pixel, 0.003);
  let closes = 0.92 * shows * smoothstep(TINY_HOLE - soft, TINY_HOLE + soft, length(tiny));
  let leans = normalize(vec3f(1.6 * hole + 0.35 * tiny / TINY_HOLE * smoothstep(0.012, 0.0, abs(length(tiny) - TINY_HOLE - 0.006)), 1));
  let sieve = silica(speck, leans, 0.85, 0.75, 0.30, 0.35 + 1.5 * dot(hole, hole) / (SMALL_HOLE * SMALL_HOLE) * 0.2);
  return Looked(mix(look.wash, sieve.wash, closes), mix(look.rough, sieve.rough, closes), normalize(mix(look.facing, sieve.facing, closes)), mix(look.glow, sieve.glow, closes), 0);
}

// How the glass of the wall looks where the eye comes to it.
fn glass_of_wall(speck: Speck, at: vec3f, pixel: f32) -> Looked {
  let way = -speck.eye;
  let small = max(0.004, 0.7 * pixel);
  let facing = shell_faces(at, small);
  // How open the place is, and how much of the light of the lamp comes to it.
  var shut = 0.0;
  for (var nth = 1; nth <= 4; nth += 1) {
    let away = 0.09 * f32(nth * nth) * 0.5;
    shut += max(away - shell_at_all(at + away * facing), 0.0) / away / f32(nth + 1);
  }
  let open = saturate(1 - 0.85 * shut);
  let level = saturate(dot(facing, speck.lamp));
  var lit = 0.0;
  if (level > 0.01) {
    lit = 1;
    var gone = 0.03;
    // How far the glass was at the step before, and how long that step was.
    var before = -1.0;
    var went = 0.0;
    for (var nth = 0; nth < 42; nth += 1) {
      let there = at + 0.025 * facing + gone * speck.lamp;
      if (there.z > SHELL_HALF + 0.02 || dot(there, SHELL_FRONT.xyz) > SHELL_FRONT.w) { break; }
      let middle = chamber_of(there.xy);
      let stands = chamber_stands(middle);
      if (stands < 0.5) {
        gone += along_to_next(there.xy - middle, speck.lamp.xy) + 0.01;
        before = -1;
        continue;
      }
      let near = shell_far(there, middle, stands);
      if (near < 0.0005) { lit = 0; break; }
      lit = min(lit, 9 * near / gone);
      // The ray may have come nearest to an edge of the glass somewhere between the two steps.
      let on = (before * before - near * near + went * went) / max(2 * went, 1e-6);
      if (before > 0 && on > 0 && on < went) {
        lit = min(lit, 9 * sqrt(max(before * before - on * on, 0.0)) / (gone - went + on));
      }
      if (lit < 0.02) { lit = 0; break; }
      before = near;
      // Each chamber knows only its own glass, so that the ray stops at every border.
      went = min(clamp(0.8 * near, 0.015 + 0.05 * gone, 0.4), along_to_next(there.xy - middle, speck.lamp.xy) + 0.004);
      gone += went;
    }
  }
  // Where the light only grazes a side, its shadow has no edge.
  lit = mix(0.15, saturate(lit), smoothstep(0.0, 0.35, level));
  // The eye looks on into the glass. The longer its way through glass is there, the more light comes back from inside.
  let inward = refract(way, facing, 0.70);
  var thick = 0.0;
  for (var nth = 1; nth <= 12; nth += 1) {
    thick += 0.076 * smoothstep(0.060, -0.050, shell_at_all(at + 0.076 * f32(nth) * inward));
  }
  var look = silica(speck, facing, open, lit, saturate(thick / 0.91), 0.22 * at.z + 0.05 * at.x);
  // From close by one sees the small balls that the glass is made of.
  let beads = smoothstep(0.0075, 0.003, pixel);
  if (beads > 0) {
    let bead = nearest_ball(at / GLASS_BEADS + 11.3);
    look.facing = normalize(look.facing + 0.55 * beads * (bead.xyz - facing * dot(bead.xyz, facing)));
    look.wash *= 1 - 0.35 * beads * smoothstep(0.40, 0.75, bead.w);
  }
  return look;
}

// How thick the sieve is that closes each small hole, how far apart its tiny holes lie, and how wide those are.
const SIEVE = 0.034;
const TINY_HOLES = 0.066;
const TINY_HOLE = 0.0225;
// The glass is made of small balls that have melted together.
const GLASS_BEADS = 0.043;
// How far the piece of the roof reaches from the middle of its flower, and where its front is cut off.
const ROOF_PIECE = 0.60;
const ROOF_FRONT = 0.355;

// How far it is to the glass of the roof from close by. The middle hole of the flower is at [0, 0], and the sea washes the side
// at height 0.
fn roof_far(at: vec3f, pixel: f32) -> f32 {
  let aside = from_small_hole(at.xy);
  let far = length(aside);
  let hole = far - SMALL_HOLE - 0.035 * smoothstep(-0.12, -SHELL_ROOF, at.z);
  var glass = round_most(abs(at.z + SHELL_ROOF / 2) - SHELL_ROOF / 2, -hole, 0.055);
  let high = -0.036 + 0.022 * (1 - far * far / (SMALL_HOLE * SMALL_HOLE));
  let tiny = TINY_HOLE - length(from_flower(aside, TINY_HOLES, 1.0));
  let sieve = max(round_most(abs(at.z - high) - SIEVE / 2, tiny, 0.014), hole - 0.02);
  let out = length(at.xy) - ROOF_PIECE - 0.045 * waves(vec3f(at.xy * 5, 2.5)).x;
  let front = dot(at, SHELL_FRONT.xyz) - ROOF_FRONT;
  glass = max(round_most(glass, out, 0.04), front);
  let whole = min(glass, max(max(sieve, out), front));
  if (whole > 0.02 || pixel > 0.012) { return whole; }
  // On the sieve the balls are smaller.
  let own = select(1.0, 0.55, sieve < glass);
  let bead = nearest_ball(at / (GLASS_BEADS * own) + 11.3);
  return whole + GLASS_BEADS * own * 0.36 * (min(bead.w, 0.75) - 0.42);
}

fn sieved(speck: Speck, plainly: Looked) -> Looked {
  let pixel = speck.pixel / speck.each;
  let start = speck.place / speck.each;
  let way = -speck.eye;
  let far = through_room(speck);
  var gone = 0.0;
  var is_met = false;
  for (var nth = 0; nth < 90; nth += 1) {
    let near = roof_far(start + gone * way, pixel);
    if (near < max(0.0004, 0.25 * pixel)) { is_met = true; break; }
    gone += 0.8 * near;
    if (gone > far) { break; }
  }
  if (!is_met) { return nothing_here(speck); }
  let at = start + gone * way;
  let small = max(0.0016, 0.7 * pixel);
  let one = vec3f(1, -1, -1);
  let two = vec3f(-1, -1, 1);
  let three = vec3f(-1, 1, -1);
  let four = vec3f(1, 1, 1);
  let facing = normalize(one * roof_far(at + small * one, pixel) + two * roof_far(at + small * two, pixel) + three * roof_far(at + small * three, pixel) + four * roof_far(at + small * four, pixel) + vec3f(1e-9));
  var shut = 0.0;
  for (var nth = 1; nth <= 4; nth += 1) {
    let away = 0.010 * f32(nth * nth);
    shut += max(away - roof_far(at + away * facing, 1.0), 0.0) / away / f32(nth + 1);
  }
  let open = saturate(1 - 0.85 * shut);
  var lit = 0.0;
  if (dot(facing, speck.lamp) > 0.01) {
    lit = 1;
    var along = 0.02;
    for (var nth = 0; nth < 18; nth += 1) {
      let there = at + 0.006 * facing + along * speck.lamp;
      if (there.z > 0.02 || dot(there, SHELL_FRONT.xyz) > ROOF_FRONT) { break; }
      let near = roof_far(there, 1.0);
      lit = min(lit, 9 * near / along);
      if (lit < 0.02) { break; }
      along += clamp(near, 0.008, 0.1);
    }
    lit = saturate(lit);
  }
  let inward = refract(way, facing, 0.70);
  var thick = 0.0;
  for (var nth = 1; nth <= 6; nth += 1) {
    thick += smoothstep(0.004, -0.004, roof_far(at + 0.045 * f32(nth) * inward, 1.0));
  }
  return silica(speck, facing, open, lit, thick / 6, 0.9 * at.z + 0.25 * at.x);
}

// A thread of DNA that is wound on a spool, layer on layer, about the z axis. The recipe says in `wide` how far one turn lies from the
// next, and the layers lie as close as they can. Two strands run round each other in it, with a wide furrow and a narrow one.
fn spooled(speck: Speck, plainly: Looked) -> Looked {
  let place = speck.place / speck.each;
  let out = length(place.xy);
  let layer = round(out / 0.8660254);
  let shift = 0.5 * abs(layer % 2);
  let turn = round(place.z + shift) - shift;
  let away = vec2f(out - 0.8660254 * layer, place.z - turn);
  let round_it = atan2(away.y, away.x);
  // It goes round once in 3.4 thousandths of a thousandth of a millimetre, and each turn begins where it likes.
  let along = 0.8660254 * layer * atan2(place.y, place.x) / 1.36 + chance(u32(i32(layer) * 64 + i32(turn * 2) + 128));
  let angle = round_it - TURN * along;
  let shows = smoothstep(3.0, 9.0, speck.each / speck.pixel);
  let one = 0.5 + 0.5 * cos(angle);
  let other = 0.5 + 0.5 * cos(angle - 2.35);
  let high = max(one * one, other * other);
  let leans = select(-one * sin(angle), -other * sin(angle - 2.35), other > one);
  let outward = vec3f(place.xy / max(out, 1e-6), 0);
  let across = -sin(round_it) * outward + vec3f(0, 0, cos(round_it));
  let forward = vec3f(-outward.y, outward.x, 0);
  var look = plainly;
  look.wash = speck.stuff.wash * mix(1.0, 0.50 + 0.72 * high, shows);
  look.facing = normalize(speck.facing + shows * leans * (0.75 * across - 0.62 * forward));
  look.glow = speck.stuff.glow + 0.10 * shows * high * high;
  return look;
}

// The inside of a small round cell that lives by light: green sheets lie one in the other, close under its skin, all round a pale
// middle. A slice has been cut out of it, so that one sees them from their edges.
// How far the sheets lie from each other, in shares of the radius of the cell.
const SHEETS = 0.128;

fn sheeted(speck: Speck, plainly: Looked) -> Looked {
  let radius = speck.radius;
  let start = speck.place / radius;
  let way = -speck.eye;
  // The slice is all that lies before two flat sides which meet in the middle.
  let one = vec3f(0.669, -0.526, 0.526);
  let other = vec3f(-0.169, 0.239, 0.956);
  var at = start;
  var facing = speck.facing;
  var is_cut = false;
  if (dot(start, one) > 0 && dot(start, other) > 0) {
    let to_one = select(1e9, -dot(start, one) / dot(way, one), dot(way, one) < -1e-4);
    let to_other = select(1e9, -dot(start, other) / dot(way, other), dot(way, other) < -1e-4);
    let gone = min(to_one, to_other);
    at = start + gone * way;
    facing = select(other, one, to_one < to_other);
    is_cut = true;
    // Past the rim of the ball there is nothing but the far side of the slice.
    if (dot(at, at) > 1) { return nothing_here(speck); }
  }
  let out = length(at);
  let pixel = speck.pixel / radius;
  let shows = smoothstep(0.045, 0.015, pixel);
  let bumps = waves(at * 3.1 + 5);
  let sheet = 0.5 + 0.5 * cos(TURN * (out + 0.012 * bumps.x) / SHEETS);
  let green = smoothstep(0.48, 0.54, out + 0.03 * bumps.y);
  let grain = nearest_ball(at / 0.10);
  let middle = mix(vec3f(0.62, 0.80, 0.42), vec3f(0.93, 0.86, 0.55), smoothstep(0.55, 0.25, grain.w));
  var wash = mix(middle, speck.stuff.wash * mix(1.0, 0.42 + 1.05 * sheet * sheet, shows), green);
  if (!is_cut) { wash = speck.stuff.wash * (1 + 0.25 * bumps.x); }
  let lean = select(0.12 * bumps, 0.25 * shows * green * sin(TURN * out / SHEETS) * at / max(out, 1e-3) + 0.35 * (1 - green) * grain.xyz, is_cut);
  return Looked(wash, speck.stuff.rough, normalize(facing + lean), speck.stuff.glow + 0.10 + 0.12 * green * sheet, 0);
}

// A small clear cell that is bent to one side, along y. What fills it shows through its skin: its thread of DNA on the outer side of
// the bend, and on the inner side the many small bodies that build its proteins.
fn filled(speck: Speck, plainly: Looked) -> Looked {
  let straight = saturate(dot(speck.facing, speck.eye));
  let aside = speck.facing - speck.eye * straight;
  // Half way through the cell, behind the place that the eye looks at.
  let inside = (speck.place - speck.eye * straight * speck.radius) / speck.each;
  let shows = smoothstep(0.022, 0.008, speck.pixel / speck.each);
  let body = nearest_ball(inside / 0.034 + 3.7);
  let bodies = shows * smoothstep(0.44, 0.30, body.w) * smoothstep(0.30, -0.20, aside.y);
  let bends = waves(inside / 0.040 + 8.1);
  let thread = shows * smoothstep(0.17, 0.05, abs(bends.x + 0.35 * bends.y)) * smoothstep(-0.10, 0.30, aside.y);
  let wash = speck.stuff.wash;
  var own = wash * (0.62 + 0.38 * straight);
  own = mix(own, wash * vec3f(0.42, 0.13, 0.22), 0.85 * bodies * straight);
  own = mix(own, vec3f(1.0, 0.90, 0.62), 0.75 * thread * straight);
  let rim = pow(1 - straight, 3.0);
  own = mix(own, mix(wash, vec3f(1), 0.45), 0.7 * rim);
  return Looked(own, speck.stuff.rough, speck.facing, speck.stuff.glow + 0.45 * rim + 0.10 * thread, 0);
}
