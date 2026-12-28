// The foam that boats leave behind them on the water: a streak behind the stern, two arms that spread from the bow, and the
// wave before it. It lies on the way that the boat has come, and stays where it is while the boat goes on.

@group(0) @binding(0) var<uniform> eye: Eye;
// The first three are bound as in files.wgsl, and the rest as in who.wgsl. The ways of all boats stand on several shelves, and
// one draw reads one of them.
@group(0) @binding(1) var<storage, read> goers: array<Goer>;
@group(0) @binding(2) var<storage, read> models: array<vec4u>;
@group(0) @binding(3) var<uniform> moment: Moment;
@group(0) @binding(4) var<storage, read> stays: array<Stay>;
@group(0) @binding(5) var<storage, read> rows: array<vec4u>;
@group(0) @binding(6) var<storage, read> pages: array<StaysPage>;
@group(0) @binding(7) var<storage, read> page_of_piece: array<u32>;
@group(0) @binding(8) var<uniform> shelf: Shelf;

// How many rows a piece of a shelf has room for.
override ROWS_A_PIECE: u32;
// The sheet of foam bends with the way in so many pieces, and reaches so many lengths of a boat past its stern.
override PIECES: u32;
override TRAILS: f32;

struct Stirred {
  @builtin(position) at: vec4f,
  // How far behind the bow a place lies, how far to the right of the way, and how far along the whole line, in metres.
  @location(0) place: vec3f,
  // How wide and how long the boat is, how strongly it stirs up the water, and how wide a pixel is, in metres.
  @location(1) @interpolate(flat) by: vec4f,
  @location(2) @interpolate(flat) up: vec3f,
  @location(3) @interpolate(flat) thing: u32,
}

@vertex
fn trail(@builtin(vertex_index) at: u32, @builtin(instance_index) which: u32) -> Stirred {
  var stirred: Stirred;
  let sort = sort_of_corner(at);
  let piece = (at & 0xffff) / 6;
  let goer = goer_of(sort, which);
  let size = size_of_sort(sort);
  if piece >= PIECES || size.w == 0 || goer.speed == 0 { return stirred; }
  let block = block_of(goer) - shelf.rows_before;
  // Its way stands on another shelf. A number below 0 goes on from the top, so one question is enough.
  if block >= arrayLength(&rows) { return stirred; }
  let page = pages[page_of_piece[block / ROWS_A_PIECE]];
  let much = length(goer.up) / page.metre;
  let corner = corner_of_face(at & 0xffff);
  let is_right = corner == 1 || corner == 2;
  let share = f32(piece + select(1u, 0u, corner > 1)) / f32(PIECES);
  let behind = mix(-0.08, 1 + TRAILS * size.w, share) * size.y;
  // Where nothing is left of the two arms, the sheet is as wide as the streak alone.
  let has_arms = behind < ARMS * size.w * size.y;
  let half = select(wide_streak(size.xy, behind), 0.5 * size.x + 2 + SPREAD * max(behind, 0), has_arms);
  let aside = select(-half, half, is_right);

  // The boat has come this way, so its foam lies along it. The wider the sheet is, the further round a place its way is
  // taken from. So it goes softly round a sharp corner, and does not fold over itself there.
  let lengths = bitcast<vec4f>(rows[block + 1]);
  let along = goer.behind + 0.5 * size.y - behind;
  let front = on_line(block, along - lengths.y + half);
  let back = on_line(block, along - lengths.y - half);
  let way = front.xy - back.xy;
  let ahead = way / max(length(way), 1e-6);
  let right = vec2f(ahead.y, -ahead.x);
  let pixel = pixel_at(0, eye) / page.metre;
  let foot = on_line(block, along - lengths.y) + vec3f((lengths.w + much * aside) * right, 0.12 + 0.6 * pixel);
  let standing = placed(stays[page.first + (rows[block].x & 0x1ff)], page);
  stirred.at = in_picture(from_stay(standing, foot, page), eye);
  stirred.place = vec3f(behind, aside, along);
  stirred.by = vec4f(size.x, size.y, size.w * much, pixel);
  stirred.up = standing.axes[2];
  stirred.thing = page.ball | ON_GROUND | ROUGH;
  return stirred;
}

// How fast the two arms spread: so many metres aside for each metre behind the bow. And how far behind it they can still be
// seen, in lengths of a boat that stirs up the water as strongly as any.
const SPREAD = 0.31;
const ARMS = 2.5;

// How far to each side the streak behind a stern can be seen, so far behind the bow.
fn wide_streak(size: vec2f, behind: f32) -> f32 {
  return 1.3 * (0.4 * size.x + 0.035 * max(behind - size.y, 0));
}

const FOAM = vec3f(0.78, 0.80, 0.80);

@fragment
fn lie(stirred: Stirred) -> Filled {
  let wide = stirred.by.x;
  let long = stirred.by.y;
  let strong = max(stirred.by.z, 0.05);
  let aside = abs(stirred.place.y);
  let from_bow = max(stirred.place.x, 0);
  let from_stern = stirred.place.x - long;
  let after = max(from_stern, 0);
  let streak = 1.05 * hump(aside / (0.40 * wide + 0.035 * after)) * exp(-after / (3.2 * long * strong));
  let arm = 0.85 * hump((aside - 0.45 * wide - SPREAD * from_bow) / (0.8 + 0.028 * from_bow))
    * exp(-from_bow / (2.1 * long * strong)) * (0.62 + 0.38 * sin(0.75 * from_bow));
  let bow = 0.9 * hump((aside - 0.52 * wide - 0.05 * from_bow) / 1.3) * exp(-from_bow / (0.7 * long));
  let begins = select(0.0, 1.0, from_stern > -0.06 * long);
  let much = strong * (begins * streak + select(0.0, arm, stirred.place.x > 0) + select(0.0, bow, stirred.place.x > -1));
  // Water that is stirred up breaks into patches, longer the way that the boat goes. They lie still on the water, so they go
  // by the place on the line.
  let patches = 0.8 + 0.42 * patchy(stirred.place.zy * vec2f(0.5, 1), stirred.by.w);
  let over = min(much, 1.2) * patches - 0.33;
  // How many pixels away the edge of the patch is.
  let far = over / max(length(vec2f(dpdx(over), dpdy(over))), 0.0001);
  let edge = told_edge(vec4f(far, vec3f(1000)), true);
  if over < 0 { discard; }
  return packed(Surface(stirred.thing, vec2f(1, edge), stirred.up, FOAM, 0, vec3f(0), 1));
}

fn hump(at: f32) -> f32 {
  return exp(-at * at);
}

// Patches by chance, as wide as a person is long. They have a mean of 0, and go up and down by about 1. Seen from afar,
// ever larger ones take their place, so none is smaller than a pixel.
fn patchy(at: vec2f, pixel: f32) -> f32 {
  let larger = max(log2(1.3 * pixel / PATCH), 0);
  let step = floor(larger);
  let one = strewn(at / (PATCH * exp2(step))) + 0.6 * strewn(at / (0.45 * PATCH * exp2(step)) + 17);
  let next = strewn(at / (2 * PATCH * exp2(step))) + 0.6 * strewn(at / (0.9 * PATCH * exp2(step)) + 17);
  return 1.9 * mix(one, next, larger - step);
}
const PATCH = 2.4;

// A number for each place that changes evenly from one to the next, from -1 to 1.
fn strewn(at: vec2f) -> f32 {
  let cell = floor(at);
  let part = at - cell;
  let soft = part * part * (3 - 2 * part);
  let low = mix(dice(cell), dice(cell + vec2f(1, 0)), soft.x);
  let high = mix(dice(cell + vec2f(0, 1)), dice(cell + 1), soft.x);
  return mix(low, high, soft.y);
}

fn dice(cell: vec2f) -> f32 {
  let whole = vec2u(vec2i(cell));
  return f32(mixed(whole.x, whole.y) >> 8) / 8388608 - 1;
}
