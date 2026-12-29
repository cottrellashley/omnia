// Works out for each picture who stands or goes along the lines of its pages: who is there, where, and which way it faces.
// Whoever lies in the picture comes into a list, those of each sort together, and the passes that draw take them from there.
//
// Nobody keeps account of them. Whoever goes there goes a whole number of rounds a day, so how much of the day is gone
// says where each of them is. The same date always gives the same places, and midnight makes no jump.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> stays: array<Stay>;
// The rows of the crowds on a page stand in the slot of its faces, behind those and behind the cover. This looks through one
// shelf of them at a time.
@group(0) @binding(2) var<storage, read> rows: array<vec4u>;
@group(0) @binding(3) var<storage, read> pages: array<StaysPage>;
@group(0) @binding(4) var<storage, read> page_of_piece: array<u32>;
@group(0) @binding(5) var<storage, read> models: array<vec4u>;
@group(0) @binding(6) var<uniform> moment: Moment;
// The first row of every block of the picture, on its shelf.
@group(0) @binding(7) var<storage, read> blocks: array<u32>;
@group(0) @binding(8) var<storage, read_write> goers: array<Goer>;
// What the chip is to draw of each sort, and then of what each lays on the ground: its foam, or its light. How many of them
// there are is found here.
@group(0) @binding(9) var<storage, read_write> draws: array<Draw, 2 * MOST_SORTS>;
@group(0) @binding(10) var<uniform> shelf: Shelf;

struct Draw {
  corners: u32,
  many: atomic<u32>,
  first_corner: u32,
  first: u32,
}

// How many rows a piece of a shelf has room for.
override ROWS_A_PIECE: u32;
// How far before its middle something has an axle, and as far behind it another one, in lengths of it.
override AXLE: f32;
// How long a day of the dates is.
override SECONDS_A_DAY: f32;

// Chance shifts nobody by more than this share of the way to the next one. `chip.ts` beside the shapes has the same number.
const SHIFTED = 0.35;

@compute @workgroup_size(64)
fn find(@builtin(global_invocation_id) at: vec3u) {
  if at.x / A_BLOCK >= shelf.blocks { return; }
  let block = blocks[shelf.first + at.x / A_BLOCK];
  let about = rows[block];
  let page = pages[page_of_piece[block / ROWS_A_PIECE]];
  let stay = stays[page.first + (about.x & 0x1ff)];
  let many = about.z & 0xffff;
  let number = (about.x >> 25) * A_BLOCK + at.x % A_BLOCK;
  if number >= many || !is_drawn(stay, page) { return; }

  let lengths = bitcast<vec4f>(rows[block + 1]);
  let long = lengths.x;
  let begins = lengths.y;
  let apart = long / f32(many);
  // How many of them come after the first one, by the clock, until this stretch begins. Whole numbers of 32 bits go round
  // as the line does, so this is exact at every hour.
  let first = u32(begins / long * 4294967296) - about.w * moment.day;
  let passed = f32(first) / 4294967296 * f32(many);
  let place = floor(passed - SHIFTED) + f32(number);
  let one = u32(i32(place) + i32(many)) % many;
  // Of every four in a file, some may not be there at this date. The page says which, by the second byte that is left to
  // whoever draws its stay. In each file somebody else is the first of the four.
  let left_out = stay.own & 0xff;
  if ((left_out >> ((one + (about.z >> 16)) % 4)) & 1) == 1 { return; }
  let chance = mixed(about.z >> 16, one);
  var along = (place - passed + SHIFTED * share_of(chance, 0)) * apart;
  along -= long * floor(along / long);
  if along >= lengths.z { return; }

  let sort = (about.x >> 9) & 0x7f;
  let size = size_of_sort(sort);
  let behind = begins + along;
  let speed = f32(about.w) * long / SECONDS_A_DAY;
  var much = come_out(stay, page);
  if speed > 0 {
    // Where a line has two ends, they come out at the one and go in at the other.
    let is_round = ((about.x >> 24) & 1) == 1;
    if !is_round { much *= saturate(min(behind, long - behind) / size.y); }
    much *= calm(chance, speed, apart, page);
  }
  if much <= 0 { return; }

  let reach = AXLE * size.y;
  let front = on_line(block, along + reach);
  let back = on_line(block, along - reach);
  let ahead = with_length_1(front - back);
  let right = with_length_1(vec3f(ahead.y, -ahead.x, 0));
  let standing = placed(stay, page);
  let foot = from_stay(standing, (front + back) / 2 + lengths.w * right, page);
  if is_outside(foot, page.metre * max(size.y, size.z) * select(4.0, 6.0, size.w > 0)) { return; }

  // Whoever stands on the left side of a street faces the other way than those on its right.
  let faces = select(1.0, -1.0, speed == 0 && lengths.w < 0);
  let as_long = much * page.metre;
  let found = atomicAdd(&draws[sort].many, 1);
  if size.w > 0 || light_of_sort(sort).z > 0 { atomicAdd(&draws[MOST_SORTS + sort].many, 1); }
  goers[begins_of(sort) + found] = Goer(
    foot,
    behind,
    faces * as_long * (standing.axes * right),
    chance,
    faces * as_long * (standing.axes * ahead),
    ((shelf.rows_before + block) / 2) | (page.ball << 22),
    as_long * (standing.axes * cross(right, ahead)),
    speed,
    foot - standing.axes[2] * over_flat(foot, page),
    much,
  );
}

// Where a line turns right back, both axles are at one place for an instant, and nobody can say which way that faces.
fn with_length_1(way: vec3f) -> vec3f {
  return way / max(length(way), 1e-6);
}

// Whether something lies so far outside the picture that neither it nor its shadow shows. It reaches so many widths.
fn is_outside(foot: vec3f, reach: f32) -> bool {
  let lands = in_picture(foot, eye);
  return any(abs(lands.xy) > lands.w + reach / eye.reach);
}

// How much is left of somebody who goes so many metres a second, as time runs faster. Things that run past one place too
// fast for the pictures of a screen seem to stand, or to run back. And whoever is through the picture before anybody has
// seen it is not drawn by itself. So the street empties, one after the other. The numbers are those of docs/limits.md,
// "Fast time": half a second of watching, and 18 and 30 of them that pass by in a second.
fn calm(chance: u32, speed: f32, apart: f32, page: StaysPage) -> f32 {
  let gone = speed * page.shortest;
  let left = 1 - max(smoothstep(9.0, 15.0, gone / apart), smoothstep(0.5, 1.0, gone * page.metre));
  return saturate(3 * left - 2 * share_of(chance, 3));
}
