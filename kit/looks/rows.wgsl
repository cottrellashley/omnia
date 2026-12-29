// The houses of a whole block, on the one solid that stands in for them from afar.
//
// That solid has a flat top and a wall along each street. So each of its pixels finds out here which house would stand
// there: how far its roof lies under the highest one, the wall of the house behind it, or the yard between two rows. The way
// of the eye and that of the light are followed over the roofs, as they are over a wall close by. All of it is made up by
// rule. It says what such a block looks like, and nothing of what stands on this one. The houses that do stand there come
// out of it as the view gets nearer.

// A block, as it is known at one of its pixels.
struct Rows {
  seed: i32,
  // How high it is, and how large a pixel is there, in metres.
  high: f32,
  pixel: f32,
  // How much larger its houses are than those of a town.
  large: f32,
  // How wide a line of the pen is, in pixels, and how much of the picture is ink and colour, from 0 to 1.
  pen: f32,
  inked: f32,
}

// The lot of one house, or the yard behind it.
struct Lot {
  // Where it begins and ends, along the block and across it, in metres from the middle of the block.
  begins: vec2f,
  ends: vec2f,
  // How far its roof lies under the top of the block, in metres.
  deep: f32,
  is_yard: bool,
  // Three shares by chance that the whole front has, and three of its own. Then how much of what is told by its own can be
  // seen, and how much of what is told by those of the front.
  front: vec3f,
  own: vec3f,
  seen: vec2f,
}

// A front of up to four houses is so wide, and so far it is from the street to the middle of the block, in metres.
const FRONT = vec2f(24, 34);
const MOST_HOUSES = 4.0;
// One house is a floor or two higher than the next.
const STOREY = 3.1;
// Houses that are lower than this differ less in height.
const HIGH_ENOUGH = 14.0;
// A block that covers more square metres than any in a town has larger buildings on it, up to so many times.
const TOWN_BLOCK = 18000.0;
const LARGEST = 2.4;

// How much larger the houses of a block are than those of a town, by how much ground it covers.
fn large_by(area: f32) -> f32 {
  return clamp(sqrt(area / TOWN_BLOCK), 1, LARGEST);
}

// How many pixels wide a house has to be, or a front, to show in part, and how many to show in full. In widths of a pixel to
// that of the house or the front.
const HOUSE_SHOWS = vec2f(0.45, 0.22);
const FRONT_SHOWS = vec2f(0.65, 0.3);

// Whether anything of its houses can be seen at all where a pixel is so large, in metres, on a block of so many square metres.
fn houses_show(pixel: f32, area: f32) -> bool {
  return pixel < FRONT_SHOWS.x * FRONT.x * large_by(area);
}

// Which house stands at a spot. Where a house is too small to be told from the next one, it is as all of its front are, and
// where that is too small as well, the block is as even as the solid.
fn lot_at(at: vec2f, rows: Rows) -> Lot {
  let lies = FRONT * rows.large;
  let row = floor(at.y / lies.y);
  // The houses of one row do not begin where those behind them do.
  let moved = fract(0.618034 * row + 0.377 * f32(rows.seed & 0xff));
  let along = at.x / lies.x + moved;
  let front = floor(along);
  let of_front = strewn(vec3i(vec2i(vec2f(front, row)), rows.seed + 29));
  let many = floor(1 + (MOST_HOUSES - 0.01) * of_front.x);
  let which = floor((along - front) * many);
  let own = fract(of_front.yzx * vec3f(61.7, 97.3, 139.1) * (which + 1));
  let wide = lies.x / many;
  let fine = rows.pixel / vec2f(wide, lies.x);
  let seen = 1 - smoothstep(vec2f(HOUSE_SHOWS.y, FRONT_SHOWS.y), vec2f(HOUSE_SHOWS.x, FRONT_SHOWS.x), fine);

  var lot: Lot;
  lot.begins = vec2f((front + which / many - moved) * lies.x, row * lies.y);
  lot.ends = lot.begins + vec2f(wide, lies.y);
  lot.front = of_front;
  lot.own = own;
  lot.seen = seen;
  let low = min(rows.high / HIGH_ENOUGH, 1) * seen.y;
  lot.deep = STOREY * low * mix(storeys_of(of_front), storeys_of(own), seen.x);

  // Two rows stand back to back, so the yards of both lie along the middle of the block.
  let more = fract(own.zxy * vec3f(23.3, 41.9, 67.1));
  let yard = step(0.5, more.x) * (4 + 7 * more.y) * seen.x;
  let is_behind = fract(row / 2) == 0;
  let from_middle = select(lot.ends.y - at.y, at.y - lot.begins.y, is_behind);
  lot.is_yard = from_middle < yard;
  if lot.is_yard { lot.deep = mix(lot.deep, 0.8 * rows.high, seen.x * seen.y); }
  let border = select(lot.ends.y - yard, lot.begins.y + yard, is_behind);
  if lot.is_yard == is_behind { lot.ends.y = border; } else { lot.begins.y = border; }
  return lot;
}

// How many floors a house is lower than the highest ones, by its shares.
fn storeys_of(own: vec3f) -> f32 {
  return floor(2.7 * own.x);
}

// How light the roof of a house is beside the others, how light its walls are, and how much redder.
fn tones_there(lot: Lot) -> vec3f {
  return mix(vec3f(1, 1, 0), mix(tones_of(lot.front), tones_of(lot.own), lot.seen.x), lot.seen.y);
}

// The same by its shares. One roof of nine is painted white.
fn tones_of(own: vec3f) -> vec3f {
  let more = fract(own * vec3f(17.3, 29.9, 43.7));
  return vec3f(select(0.64 + 0.56 * more.x, 1.8, own.y > 0.89), 0.66 + 0.68 * more.y, 2 * more.z - 1);
}

// What the eye meets on its way down over the roofs of a block.
struct OnRow {
  lot: Lot,
  // Where that is, along the block and across it, and how far under the top of the block.
  at: vec2f,
  deep: f32,
  // The way that a wall faces which the eye meets there. It is 0 on a roof.
  faces: vec2f,
  // The lot that the eye has passed over last, and how far the roof of that ends beside the pixel, in pixels.
  before: Lot,
  far: f32,
}

// `way` is how far the eye gets along and across for each metre that it goes down, and `scale` how many pixels a metre has
// along and across.
fn met_on_row(at: vec2f, way: vec2f, scale: vec2f, rows: Rows) -> OnRow {
  var met: OnRow;
  met.at = at;
  met.lot = lot_at(at, rows);
  met.before = met.lot;
  met.far = 1000;
  let goes = select(vec2f(-1), vec2f(1), way > vec2f(0));
  let fast = max(abs(way), vec2f(0.0001));
  var axis = vec2f(0);
  for (var nth = 0; nth < 3; nth += 1) {
    let lot = met.lot;
    if lot.deep < met.deep {
      // The next house is higher than the eye is by now, so this is its wall.
      met.faces = -axis * goes;
      return met;
    }
    let left = abs(select(lot.begins, lot.ends, way > vec2f(0)) - met.at) / fast;
    let further = min(left.x, left.y);
    if met.deep + further >= lot.deep {
      met.at += (lot.deep - met.deep) * way;
      met.deep = lot.deep;
      return met;
    }
    axis = select(vec2f(0, 1), vec2f(1, 0), left.x < left.y);
    met.at += further * way;
    met.deep += further;
    met.before = lot;
    met.far = (lot.deep - met.deep) * dot(axis, fast * scale);
    met.lot = lot_at(met.at + 0.02 * axis * goes, rows);
  }
  return met;
}

// How much of a pixel on a roof lies in the shadow of the house beside it that the light comes over. `light` is how far it
// comes from, along and across, for each metre up.
fn shade_on_row(met: OnRow, light: vec2f, scale: vec2f, rows: Rows) -> f32 {
  let goes = select(vec2f(-1), vec2f(1), light > vec2f(0));
  let fast = max(abs(light), vec2f(0.0001));
  let left = abs(select(met.lot.begins, met.lot.ends, light > vec2f(0)) - met.at) / fast;
  let axis = select(vec2f(0, 1), vec2f(1, 0), left.x < left.y);
  let up = min(left.x, left.y);
  let pixel = 1 / dot(scale * fast, axis);
  // A house beside it that is as high as any throws its shadow so far.
  if up - pixel / 2 >= met.deep { return 0; }
  let other = lot_at(met.at + light * up + 0.02 * axis * goes, rows);
  return band(up, 0, max(met.deep - other.deep, 0), pixel);
}

// The top of a block. `runs` has how far along the block a pixel to the right lies and one below, and then how far across it.
//
// Many houses are only a few pixels wide, and the wall between two roofs is often thinner than one. So a pixel does not show
// what its middle does. It shows as much of the roof that the eye meets, of the one beside that and of the wall between them
// as they cover of it, and each of them in its own light.
fn roofs_of_block(on: OnRoof, rows: Rows, runs: mat2x2f) -> Painted {
  let scale = 1 / max(vec2f(length(runs[0]), length(runs[1])), vec2f(0.0001));
  let way = -on.behind;
  let light = on.lamp.xy / max(on.lamp.z, 0.15);
  let met = met_on_row(on.at, way, scale, rows);
  let lot = met.lot;
  var much = vec3f(1, 0, 0);
  var beside = met.before;
  var far = met.far;
  // The way from the higher of the two to the lower one, and how much higher it is.
  var faces = met.faces;
  var rises = 0.0;
  var shade = vec2f(0);
  if any(faces != vec2f(0)) {
    // The eye meets the wall of a house, and the lower roof before it ends at its foot.
    rises = beside.deep - lot.deep;
    let to_top = (met.deep - lot.deep) * dot(abs(faces), abs(way) * scale);
    let ends = max(vec2f(0.5) - vec2f(to_top, far), vec2f(0));
    much = vec3f(ends, 1 - ends.x - ends.y);
    far = min(far, to_top);
  } else {
    let low = (met.at - lot.begins) * scale;
    let high = (lot.ends - met.at) * scale;
    let near = min(low, high);
    let axis = select(vec2f(0, 1), vec2f(1, 0), near.x < near.y);
    let to_side = dot(near, axis);
    if to_side < far {
      far = to_side;
      if to_side < 0.5 {
        let out = axis * select(-1.0, 1.0, dot(axis, high) < dot(axis, low));
        beside = lot_at(met.at + out * (to_side / dot(axis, scale) + 0.02), rows);
        rises = abs(beside.deep - lot.deep);
        faces = select(-out, out, lot.deep < beside.deep);
        let wall = min(max(-dot(faces, way), 0) * rises * dot(axis, scale), 0.5 - to_side);
        much = vec3f(0.5 + to_side, 0.5 - to_side - wall, wall);
        // From here on only the shadow on the one beside is asked for.
        if lot.deep >= beside.deep { rises = 0; }
      }
    } else if far < 0.5 {
      much = vec3f(0.5 + far, 0.5 - far, 0);
    }
    shade.x = min(shade_on_row(met, light, scale, rows), much.x);
  }
  // The higher one throws its shadow on the lower one, and may hide some of that from the eye.
  let falls = max(-dot(faces, light) - max(dot(faces, way), 0), 0) * rises * dot(abs(faces), scale);
  shade.y = min(falls, much.y);
  var lit = vec3f(much.xy - shade, much.z * saturate(dot(faces, light)));

  let head = head_on(met, way, light, rows);
  let roof = bare_roof(on).colour * (1 + 0.5 * head.x);
  lit.x *= 1 - head.y;
  let tones = mat2x3f(tones_there(lot), tones_there(beside));
  let walled = select(tones[1], tones[0], lot.deep <= beside.deep);
  let colour = much.x * roof_of_lot(roof, lot, tones[0].x) + much.y * roof_of_lot(roof, beside, tones[1].x) + much.z * walls_of_lot(on.walls, walled);
  let open = (much.x + much.y) * (1 - 0.35 * saturate(lot.deep / 12)) + 0.75 * much.z;
  return with_line(Painted(colour, 0, vec3f(0), open, lit.x + lit.y + lit.z), far, lot, scale, rows);
}

// The head of the stairs on a roof, or a tank: how much of a pixel shows its top, and how much its shadow and its dark side.
fn head_on(met: OnRow, way: vec2f, light: vec2f, rows: Rows) -> vec2f {
  let lot = met.lot;
  let seen = lot.seen.x * (1 - smoothstep(0.55, 1.1, rows.pixel / HEAD.y));
  if seen <= 0 || lot.is_yard || any(met.faces != vec2f(0)) { return vec2f(0); }
  let from_it = met.at - mix(lot.begins, lot.ends, 0.28 + 0.44 * fract(lot.own.y * vec2f(23.9, 71.3)));
  let half = HEAD.xy / 2;
  let top = box_there(from_it - way * HEAD.z, -half, half, rows.pixel);
  // From its foot to where its shadow ends.
  let falls = -light * HEAD.z;
  let dark = box_there(from_it, min(falls, vec2f(0)) - half, max(falls, vec2f(0)) + half, rows.pixel);
  return seen * vec2f(top, max(dark - top, 0));
}

// How much of a pixel lies between two corners.
fn box_there(at: vec2f, low: vec2f, high: vec2f, pixel: f32) -> f32 {
  let covers = saturate((min(at + pixel / 2, high) - max(at - pixel / 2, low)) / pixel);
  return covers.x * covers.y;
}
// How wide it is, how long and how high, in metres.
const HEAD = vec3f(3.2, 4.6, 2.8);

fn roof_of_lot(roof: vec3f, lot: Lot, tone: f32) -> vec3f {
  // Gravel is warmer than the grey of the block, and tar is colder.
  let warm = lot.seen.x * (2 * fract(lot.own.y * 57.7) - 1);
  return mix(roof * tone * (1 + warm * vec3f(0.08, 0, -0.12)), YARD, select(0, 0.7, lot.is_yard));
}
const YARD = vec3f(0.075, 0.09, 0.055);

fn walls_of_lot(walls: vec3f, tones: vec3f) -> vec3f {
  return walls * tones.y * (1 + tones.z * vec3f(0.14, -0.04, -0.26));
}

// A wall of a block. `at` is a spot inside the house that it belongs to, along the block and across it.
fn walls_of_block(known: OnWall, at: vec2f, rows: Rows, runs: mat2x2f) -> Painted {
  let scale = 1 / max(vec2f(length(runs[0]), length(runs[1])), vec2f(0.0001));
  let lot = lot_at(at, rows);
  var on = known;
  on.colour = walls_of_lot(known.colour, tones_there(lot));
  on.seed = known.seed + i32(lot.begins.x) * 131 + i32(floor(at.y / FRONT.y)) * 17;
  on.own = strewn(vec3i(on.seed, 1, 1));
  let low = (at - lot.begins) * scale;
  let high = (lot.ends - at) * scale;
  let painted = wall_with_floors(on, PUNCHED, 3.3, max(round(known.edge / 2.9), 1));
  return with_line(painted, min(min(low.x, high.x), min(low.y, high.y)), lot, scale, rows);
}

// The line of the pen where one house ends and the next begins, as long as a house is wide enough for one.
fn with_line(painted: Painted, far: f32, lot: Lot, scale: vec2f, rows: Rows) -> Painted {
  let wide = (lot.ends - lot.begins) * scale;
  let room = smoothstep(2.5, 7, min(wide.x, wide.y));
  return covered_by(painted, vec3f(0), 0.6 * room * rows.inked * saturate(rows.pen / 2 + 0.5 - far));
}
