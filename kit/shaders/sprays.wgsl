// Where the leaves and the stalks are of all crowns that do not lie in clumps: palms, ferns, grass, moss, trees that fork.
// `kit/templates/crowd/sprays.ts` has the same rule, line by line, for whoever asks without the chip.
//
// All lengths are counted in half the width of the crown, from its middle, to the right, ahead and up. A leaf has a true
// size, a true direction and two sides, so it looks the same in the picture of a crown and close by. This needs `GROWTHS`,
// and stands behind `leaves.wgsl`.

struct SprayLeaf {
  // Not every number has a leaf.
  is_there: bool,
  place: vec3f,
  // Which way it points, and which way it looks. Both are 1 long, and at right angles.
  points: vec3f,
  faces: vec3f,
  // Half as long and half as wide as it is.
  half: vec2f,
  // How light it is beside the others, and how much of the sky it sees.
  light: f32,
  open: f32,
}

struct Stalk {
  strip: Strip,
  // Thick limbs end round.
  is_round: bool,
}

const TURN = 6.2831853;
// Each stalk turns so far on from the one before it. So no two lie above each other.
const GOLDEN = 2.3999632;

// How many stalks a crown draws.
fn stalks_of(growth: Growth) -> u32 {
  return select(growth.stalks, 0, growth.lies == LIE_ON_A_CUSHION);
}

fn stalk_of(crown: u32, which: u32, growth: Growth) -> Stalk {
  if growth.lies == LIE_ON_RIBS { return thick_limb_of(crown, which, growth); }
  if growth.forks.x > 0 { return Stalk(fork_of(crown, which, growth), false); }
  let dice = strewn(vec3u(crown, which, 51));
  let first = strewn(vec3u(crown, 0, 52)).x;
  var old = (f32(which) + 0.5) / f32(growth.stalks);
  var turn = GOLDEN * f32(which) + TURN * first;
  var aside = growth.spread;
  if growth.whorl > 0 {
    let tier = which / growth.whorl;
    old = (f32(tier) + 0.5) / f32(growth.stalks / growth.whorl);
    turn = TURN * ((f32(which % growth.whorl) + 0.5 * f32(tier % 2) + 0.24 * dice.x) / f32(growth.whorl) + first);
  }
  var wide = growth.stalk;
  if growth.lies == LIE_AS_BLADES {
    // The further out a blade stands, the further it leans out.
    old = dice.x;
    aside *= sqrt(old);
    wide = vec2f(0);
  }
  let rise = mix(growth.rises.x, growth.rises.y, old) + 0.16 * (dice.y - 0.5);
  let long = mix(growth.long.x, growth.long.y, old) * mix(0.9, 1.06, dice.z);
  let flat = vec2f(cos(turn), sin(turn));
  let starts = vec3f(flat * aside, mix(growth.starts.x, growth.starts.y, old));
  let goes = vec3f(cos(rise) * flat, sin(rise));
  let sinks = mix(growth.sags.x, growth.sags.y, old) * long;
  return Stalk(Strip(starts, starts + 0.5 * long * goes, starts + long * goes - vec3f(0, 0, sinks), wide), false);
}

// A stalk that forks again and again. The first of a tree is 1, and the two that leave a stalk have twice its number, and one
// more.
fn fork_of(crown: u32, which: u32, growth: Growth) -> Strip {
  let of_each = (1u << growth.forks.x) - 1;
  let tree = which / of_each;
  let trees = growth.stalks / of_each;
  let own = which % of_each + 1;
  let level = firstLeadingBit(own);
  let root = strewn(vec3u(crown, tree, 54));
  let turn = select(TURN * (f32(tree) / f32(trees) + 0.12 * root.x), GOLDEN * f32(tree) + root.x, trees > 2);
  let aside = growth.spread * sqrt((f32(tree) + 0.5) / f32(trees));
  let at = GOLDEN * f32(tree);
  var starts = vec3f(aside * cos(at), aside * sin(at), growth.starts.x);
  let rise = mix(growth.rises.x, growth.rises.y, root.y);
  var goes = vec3f(cos(rise) * cos(turn), cos(rise) * sin(turn), sin(rise));
  // The plane in which a stalk forks turns a quarter round from one fork to the next.
  var across = vec3f(-sin(turn), cos(turn), 0);
  var long = mix(growth.long.x, growth.long.y, root.z);
  var before = goes;
  var ends = starts;
  for (var depth = 0u; depth <= level; depth += 1) {
    let number = own >> (level - depth);
    let dice = strewn(vec3u(crown, tree * 64 + number, 55));
    before = goes;
    if depth > 0 {
      starts = ends;
      let leans = (f32(number & 1) * 2 - 1) * mix(0.3, 0.52, dice.x);
      goes = normalize(cos(leans) * before + sin(leans) * across);
      across = normalize(cross(before, across));
      across = normalize(across + 0.5 * (dice.y - 0.5) * before - dot(across, goes) * goes);
      long *= mix(0.72, 0.86, dice.z);
    }
    ends = starts + long * goes;
  }
  let thinner = pow(growth.stalk.y / growth.stalk.x, f32(level));
  // It leaves its stalk the way that this went, and comes to its own way from there.
  let bends = starts + 0.4 * long * (0.6 * before + 0.4 * goes);
  return Strip(starts, bends, ends - vec3f(0, 0, growth.sags.x * long), growth.stalk * thinner);
}

// The limbs of what has thick ones: one that stands in the middle, and arms that leave it and turn up.
fn thick_limb_of(crown: u32, which: u32, growth: Growth) -> Stalk {
  let tall = growth.tall;
  let top = mix(0.9, 0.98, strewn(vec3u(crown, 0, 56)).x) * tall;
  if which == 0 {
    return Stalk(Strip(vec3f(0, 0, -tall), vec3f(0, 0, 0.5 * (top - tall)), vec3f(0, 0, top), growth.stalk), true);
  }
  let arm = (which - 1) / 2;
  let dice = strewn(vec3u(crown, arm, 57));
  let turn = GOLDEN * f32(arm) + TURN * strewn(vec3u(crown, 0, 52)).x;
  // One picture has all its arms, and the next one has a few.
  let is_there = arm < select(2u, 4u, crown % 2 == 0);
  let reach = mix(0.52, 0.76, dice.x) * vec2f(cos(turn), sin(turn));
  let leaves_at = mix(-0.35, 0.18, dice.y) * tall;
  let over = vec3f(reach, leaves_at + 0.5);
  let wide = select(0.0, 0.72 * growth.stalk.y, is_there);
  if which % 2 == 1 {
    return Stalk(Strip(vec3f(0, 0, leaves_at), vec3f(reach, leaves_at + 0.06), over, vec2f(0.8, 1) * wide), false);
  }
  let high = over.z + mix(0.4, 1.1, strewn(vec3u(crown, arm, 58)).x) * 0.4 * tall;
  let ends = vec3f(reach, min(high, 0.92 * top));
  return Stalk(Strip(over, 0.5 * (over + ends), ends, vec2f(1, 0.94) * wide), true);
}

fn leaf_on_spray(crown: u32, which: u32, growth: Growth) -> SprayLeaf {
  if growth.lies == LIE_ON_A_CUSHION { return star_of(crown, which, growth); }
  let own = which % growth.leaves;
  let at_stalk = which / growth.leaves;
  var leaf: SprayLeaf;
  if growth.forks.x > 0 {
    let level = firstLeadingBit(at_stalk % ((1u << growth.forks.x) - 1) + 1);
    if level < growth.forks.y { return leaf; }
  }
  let stalk = stalk_of(crown, at_stalk, growth);
  let strip = stalk.strip;
  let dice = strewn(vec3u(crown, which, 61));
  let of_stalk = strewn(vec3u(crown, at_stalk, 63));
  if growth.lies == LIE_ON_RIBS { return spines_of(stalk, own, growth, dice); }
  if growth.lies == LIE_AS_BLADES { return piece_of_blade(strip, own, growth, of_stalk); }
  leaf.is_there = true;
  if growth.lies == LIE_AT_ENDS {
    leaf.points = normalize(heads(strip, 1));
    leaf.half = growth.leaf * mix(0.8, 1.1, dice.x);
    leaf.place = strip.ends + 0.8 * leaf.half.x * leaf.points;
    // What is round looks at everybody.
    leaf.faces = at_right_angles(vec3f(0, -0.70710678, 0.70710678), leaf.points);
    leaf.light = mix(0.8, 1.2, dice.y);
    leaf.open = 1;
    return leaf;
  }
  let more = strewn(vec3u(crown, which, 62));
  let goes = strip.ends - strip.starts;
  let is_pair = growth.lies == LIE_IN_PAIRS;
  let together = select(max(growth.rings, 1), 2, is_pair);
  let rows = growth.leaves / together;
  let row = own / together;
  let share = (f32(row) + 0.5 + select(0.4, 0.0, growth.rings > 0) * (dice.x - 0.5)) / f32(rows);
  let at = mix(growth.bare, 1, share);
  let ahead = normalize(heads(strip, at));
  let aside = at_right_angles(normalize(vec3f(goes.y, -goes.x, 0.0001)), ahead);
  let over = cross(aside, ahead);
  let leans = mix(growth.leans.x, growth.leans.y, share) + 0.12 * (dice.y - 0.5);
  let round = select(GOLDEN * f32(own), TURN * f32(own % together) / f32(together) + 0.7 * f32(row), growth.rings > 0);
  let lifts = select(round + TURN * of_stalk.y, growth.lifts + 0.22 * (dice.z - 0.5), is_pair);
  let side = select(1.0, 1 - 2 * f32(own % 2), is_pair);
  let out = side * cos(lifts) * aside + sin(lifts) * over;
  leaf.points = cos(leans) * ahead + sin(leans) * out;
  let size = tapered(growth.tapers, share);
  let longest = min(growth.leaf.x, 0.45 * length(goes));
  leaf.half = vec2f(longest * size * mix(0.9, 1.06, more.x), growth.leaf.y * mix(1, size, 0.6));
  let thick = select(mix(strip.wide.x, strip.wide.y, at), 0.0, is_pair);
  leaf.place = along(strip, at) + thick * out + leaf.half.x * leaf.points;
  // One of a pair lies in the plane of the whole spray, and is rolled a little. One of a round looks out and ahead.
  if is_pair {
    leaf.faces = rolled(normalize(side * cross(out, ahead)), leaf.points, 0.7 * (more.y - 0.5));
  } else {
    leaf.faces = rolled(cos(leans) * out - sin(leans) * ahead, leaf.points, 0.9 * (more.y - 0.5));
  }
  leaf.light = mix(0.86, 1.14, of_stalk.z) * mix(0.82, 1.2, more.z);
  leaf.open = open_at(leaf.place, growth);
  return leaf;
}

// Each piece of a blade is so much narrower at its end than where it begins.
const NARROWER = 0.83;

// One of the pieces of a blade of grass.
fn piece_of_blade(strip: Strip, own: u32, growth: Growth, dice: vec3f) -> SprayLeaf {
  let begins = along(strip, f32(own) / f32(growth.leaves));
  let ends = along(strip, f32(own + 1) / f32(growth.leaves));
  let long = distance(begins, ends);
  let points = (ends - begins) / long;
  let all = strip.ends - strip.starts;
  let over = normalize(cross(vec3f(all.y, -all.x, 0.0001), points));
  let place = 0.5 * (begins + ends);
  let half = vec2f(0.53 * long, growth.leaf.y * mix(0.75, 1.2, dice.x) * pow(NARROWER, f32(own)));
  let light = mix(0.72, 1.28, dice.z) * mix(0.8, 1.14, f32(own) / f32(growth.leaves));
  let open = mix(open_at(place, growth), 1, 0.35);
  return SprayLeaf(true, place, points, rolled(over, points, 2.2 * (dice.y - 0.5)), half, light, open);
}

// Which way a leaf counts as looking where light falls on it, as the eye sees that. A blade of grass is so thin that light
// comes through it, and so many stand together that they are as light as the ground they stand on.
fn lit_way(faces: vec3f, growth: Growth) -> vec3f {
  if growth.lies != LIE_AS_BLADES { return faces; }
  return normalize(faces + 2 * as_seen(vec3f(0, 0, 1)));
}

// How far the stars of a cushion lean toward the eye.
const LEANS = 0.35;
// Three waves run over a cushion, each another way. Together they make its hills.
const HILLS = mat3x3f(8.3, -2.1, 5.2, 3.4, 9.2, -6.7, 4.4, -6.1, -3.9);

// One of the stars of a cushion. They lie all over a dome that is not quite even.
fn star_of(crown: u32, which: u32, growth: Growth) -> SprayLeaf {
  let dice = strewn(vec3u(crown, which, 61));
  let more = strewn(vec3u(crown, which, 62));
  let up = 1 - 1.04 * (f32(which) + 0.5) / f32(growth.leaves);
  let turn = GOLDEN * f32(which);
  let out = vec3f(sqrt(max(1 - up * up, 0)) * vec2f(cos(turn), sin(turn)), up);
  let waves = HILLS * out + vec3f(0, 1.7, 4.1) * f32(1 + crown % 2);
  let hill = dot(sin(waves), vec3f(1)) / 3;
  let place = 0.94 * (1 + 0.05 * hill) * mix(0.96, 1.01, dice.x) * out * vec3f(1, 1, growth.tall);
  // At its rim they lean toward the eye a little, or one would see through between them there.
  let leans = LEANS * vec3f(0, -1, 1) - 0.04 * (cos(waves) * HILLS);
  let faces = normalize(normalize(out / vec3f(1, 1, growth.tall)) + leans + 0.5 * (more - 0.5));
  let spin = TURN * dice.y;
  // At right angles to where they face. No star faces the ground, so nothing here is divided by next to nothing.
  let one = vec3f(1, 0, 0) - faces.x / (1 + faces.z) * (faces + vec3f(0, 0, 1));
  let points = cos(spin) * one + sin(spin) * cross(faces, one);
  let half = growth.leaf * mix(0.7, 1.12, dice.z);
  // Between its hills a cushion is dark.
  let light = mix(0.75, 1.25, more.z) * mix(0.55, 1.3, saturate(0.5 + 0.8 * hill));
  return SprayLeaf(true, place, points, faces, half, light, mix(0.55, 1, saturate(1.3 * up + 0.2)));
}

// So many ribs a thick limb has all round, and the way that says where the first one is. One of them looks at the eye.
const RIBS = 16u;
const FIRST_RIB = vec3f(0.55557, 0.83147, 0.02);

// How far round a thick limb a place on it is, from 0 to 1 for each rib, with the crest in the middle. The limb goes `ahead`
// there and the eye sees the place so far `across`, from -1 to 1. Then whether the ribs are counted to the right or to the
// left.
fn on_ribs(ahead: vec3f, across: f32) -> vec2f {
  let aside = normalize(cross(ahead, as_seen(FIRST_RIB)));
  let over = cross(aside, ahead);
  let right = normalize(vec3f(-ahead.y, ahead.x, 0));
  let toward = cross(ahead, right) * select(-1.0, 1.0, cross(ahead, right).z > 0);
  let out = across * right + sqrt(max(1 - across * across, 0)) * toward;
  let turn = atan2(dot(out, over), dot(out, aside));
  let first = vec2f(dot(toward, aside), dot(toward, over));
  let way = first.x * dot(right, over) - first.y * dot(right, aside);
  return vec2f(f32(RIBS) * turn / TURN, sign(way));
}

// The spines of a thick limb. They stand on its ribs, one bunch above the other.
fn spines_of(stalk: Stalk, own: u32, growth: Growth, dice: vec3f) -> SprayLeaf {
  var leaf: SprayLeaf;
  let strip = stalk.strip;
  if strip.wide.x == 0 { return leaf; }
  // They stand as far apart on a short limb as on the longest one.
  let part = distance(strip.starts, strip.ends) / (2 * growth.tall);
  let rows = max(u32(round(f32(growth.leaves / RIBS) * part)), 2);
  let rib = own % RIBS;
  if own / RIBS >= rows { return leaf; }
  let share = (f32(own / RIBS) + 0.5 * f32(rib % 2) + 1) / (f32(rows) + 1);
  let ahead = normalize(heads(strip, share));
  let aside = normalize(cross(ahead, FIRST_RIB));
  let turn = TURN * (f32(rib) + 0.5) / f32(RIBS);
  let out = cos(turn) * aside + sin(turn) * cross(aside, ahead);
  // Where the limb ends round they stand closer to its middle.
  let wide = mix(strip.wide.x, strip.wide.y, share);
  let left = (1 - share) * distance(strip.starts, strip.ends) / wide;
  let inside = select(1.0, sqrt(max(1 - (1 - left) * (1 - left), 0)), stalk.is_round && left < 1);
  leaf.is_there = true;
  leaf.place = along(strip, share) + 1.03 * wide * inside * out;
  leaf.points = ahead;
  leaf.faces = out;
  leaf.half = growth.leaf * mix(0.8, 1.15, dice.x);
  leaf.light = mix(0.8, 1.2, dice.y);
  leaf.open = 1;
  return leaf;
}

// How long the leaves of a stalk are there, beside the longest.
fn tapered(tapers: vec2f, share: f32) -> f32 {
  let rest = saturate((share - 0.4) / 0.6);
  return mix(tapers.x, 1, smoothstep(0, 0.4, share)) * mix(1, tapers.y, rest * rest);
}

// How much of the sky a leaf sees. Those by the stem have all others over them.
fn open_at(place: vec3f, growth: Growth) -> f32 {
  let deep = length(place / vec3f(1, 1, growth.tall));
  return clamp(0.12 + 1.15 * deep, 0.3, 1) * mix(0.68, 1, saturate(0.65 + 0.6 * place.z / growth.tall));
}

// Turns a way round another one that is 1 long and at right angles to it.
fn rolled(out: vec3f, round: vec3f, turn: f32) -> vec3f {
  return cos(turn) * out + sin(turn) * cross(round, out);
}

// What of a way lies at right angles to another one, 1 long.
fn at_right_angles(way: vec3f, to: vec3f) -> vec3f {
  return normalize(way - dot(way, to) * to);
}

// How far along a strip that ends round one of its places lies, from 0 at its start to 1 at its end, and how wide it is there
// beside its own width. It ends in half a ball. That looks round from everywhere, so seen aslant it reaches past the end.
fn cut_round(place: u32, seen: Strip) -> vec2f {
  if place == 0 { return vec2f(0, 1); }
  let cuts = array<vec2f, 4>(vec2f(0, 1), vec2f(0.5, 0.866), vec2f(0.866, 0.5), vec2f(1, 0));
  let cut = cuts[place - 1];
  let ball = seen.wide.y / max(vec2f(distance(seen.starts, seen.ends), distance(seen.starts.xy, seen.ends.xy)), vec2f(0.001));
  return vec2f(max(1 - ball.x, 0) + ball.y * cut.x, cut.y);
}

// The same strip as the eye sees it: a place on one of its pieces. `side` says at which end of the piece, and at which edge.
// The last number says how far this lies under the middle of its foot, in halves of the width there.
fn beside_stalk(seen: Strip, is_round: bool, piece: u32, side: vec2f) -> vec4f {
  let place = piece + select(0u, 1u, side.x > 0);
  var cut = vec2f(f32(place) / f32(PIECES), 1);
  if is_round { cut = cut_round(place, seen); }
  let ahead = normalize(heads(seen, cut.x).xy + vec2f(0.0001, 0));
  let wide = cut.y * mix(seen.wide.x, seen.wide.y, cut.x);
  var middle = along(seen, cut.x);
  var under = -distance(middle.xy, seen.starts.xy) / max(seen.wide.x, 0.0001);
  if is_round && place == 0 {
    // What is thick stands on the ground, and the front of its foot is seen that much lower.
    under = FRONT;
    middle -= vec3f(FRONT * wide * ahead, 0);
  }
  return vec4f(middle + vec3f(side.y * wide * vec2f(-ahead.y, ahead.x), 0), under);
}

const FRONT = 0.70710678;

// Whether this lies past the round front of a foot. `across` runs from -1 to 1.
fn is_past_foot(under: f32, across: f32) -> bool {
  return under > FRONT * sqrt(max(1 - across * across, 0));
}

// How many times as high as a ball a crown looks that is so many times as high as wide.
fn long_of(tall: f32) -> f32 {
  return sqrt(0.5 + 0.5 * tall * tall);
}

// Leaves have two sides alike. This is the one that the eye sees.
fn to_the_eye(faces: vec3f) -> vec3f {
  return select(-faces, faces, faces.z >= 0);
}

// The largest leaf of a crown is so many times as large as its growth says, at most.
const LARGEST = 1.25;

// A leaf in 16 bytes: its place, how light it is and how much of the sky it sees, which way it points, and then how far it is
// rolled round that, how long and how wide it is.
fn told_leaf(leaf: SprayLeaf, growth: Growth) -> vec4u {
  let place = in_steps(as_seen(leaf.place) / vec3f(1, vec2f(long_of(growth.tall))));
  let points = as_seen(leaf.points);
  let way = vec3u(round(points * 511 + 512));
  let faces = to_the_eye(as_seen(leaf.faces));
  // From the side that looks at the eye as far as it can.
  let level = level_of(points);
  let roll = atan2(dot(faces, cross(points, level)), dot(faces, level));
  let skin = vec2u(round(saturate(vec2f(leaf.light / 2, leaf.open)) * 255));
  let half = vec2u(round(saturate(leaf.half / (LARGEST * growth.leaf)) * 255));
  return vec4u(
    place.x | (place.y << 16),
    place.z | (skin.x << 16) | (skin.y << 24),
    way.x | (way.y << 10) | (way.z << 20),
    1 | (u32(round((roll / 3.1415927 + 0.5) * 127)) << 1) | (half.x << 8) | (half.y << 16) | (255u << 24),
  );
}

// The side of whatever points that way which looks at the eye the most.
fn level_of(points: vec3f) -> vec3f {
  return normalize(vec3f(-points.z * points.xy, 1.0001 - points.z * points.z));
}

struct ToldLeaf {
  // Its place, in halves of the crown. What lies up and toward the eye is told in shares of how high the crown looks.
  place: vec3f,
  points: vec3f,
  faces: vec3f,
  half: vec2f,
  light: f32,
  open: f32,
}

fn leaf_told(told: vec4u, growth: Growth) -> ToldLeaf {
  let place = from_steps(vec3u(told.x, told.x >> 16, told.y));
  let points = normalize((vec3f((vec3u(told.z) >> vec3u(0, 10, 20)) & vec3u(1023)) - 512) / 511);
  let roll = (f32((told.w >> 1) & 0x7f) / 127 - 0.5) * 3.1415927;
  let half = vec2f((vec2u(told.w) >> vec2u(8, 16)) & vec2u(0xff)) / 255 * LARGEST * growth.leaf;
  let skin = vec2f((vec2u(told.y) >> vec2u(16, 24)) & vec2u(0xff)) / 255;
  return ToldLeaf(place, points, rolled(level_of(points), points, roll), half, 2 * skin.x, skin.y);
}

// A stalk is told as other wood is. What is left over says whether it ends round.
fn told_stalk(stalk: Stalk, growth: Growth) -> ToldStrip {
  let flat = vec3f(1, vec2f(1 / long_of(growth.tall)));
  let seen = seen_stalk(stalk.strip);
  let starts = in_steps(seen.starts * flat);
  let bends = in_steps(seen.bends * flat);
  let ends = in_steps(seen.ends * flat);
  return ToldStrip(
    array<u32, 5>(
      starts.x | (starts.y << 16),
      starts.z | (bends.x << 16),
      bends.y | (bends.z << 16),
      ends.x | (ends.y << 16),
      ends.z | select(0u, 0x10000u, stalk.is_round),
    ),
    pack2x16float(stalk.strip.wide),
  );
}

// A stalk as the eye sees it.
fn seen_stalk(strip: Strip) -> Strip {
  return Strip(as_seen(strip.starts), as_seen(strip.bends), as_seen(strip.ends), strip.wide);
}
