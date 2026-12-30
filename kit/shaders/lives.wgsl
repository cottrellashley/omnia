// What stands on the ground: who of it is drawn at the date of the picture, and where. A shader that draws houses, trees
// or people is given both lists, and asks here for the rest. How any of them looks is up to that shader.

// One stay, as contract/lives.ts lays it out in the table of a page.
struct Stay {
  // The notches of its start and its end.
  notches: u32,
  // How far across it stands in the tile of its page, and its model.
  across: u32,
  // How far up, and how sure it is.
  up: u32,
  // When it started, in seconds from the middle of the notches, and how long it lasts.
  began: f32,
  lasts: f32,
  // Its turn, its size and a number that it has by chance.
  turned: u32,
  // How high the ground lies under it. The highest byte belongs to whoever draws it, and so does the last word.
  high: u32,
  own: u32,
}

// One page of stays, as the brain has placed it in the picture. engine/plan/lives.ts writes it.
struct StaysPage {
  // The face of the cube that its tile lies on, as the eye sees it: right on it, up on it, and out through its middle.
  face: mat3x3f,
  // A place in the tile that lies near the middle of the picture, in widths from there, and how far that is from the
  // middle of the ball. It has the height that the page counts from.
  near: vec3f,
  radius: f32,
  // The same place in steps of the tile, and as the tangents of its two angles on the face.
  near_steps: vec2u,
  near_on_face: vec2f,
  // How large the angle of one step is, in radians.
  step: f32,
  // How long a metre is, in widths, and how large something is as it begins to come out.
  metre: f32,
  comes_out: f32,
  // Whatever lasts less long is not drawn by itself, in seconds of the block. Nor is anything of a smaller step of size.
  shortest: f32,
  least: u32,
  // The last notch that the date has reached, or -1, and the date in seconds from the middle of the notches.
  reached: i32,
  now: f32,
  // The first of its stays in the list of all pages, and how many there are. What follows them is no longer true.
  first: u32,
  many: u32,
  // The ball that they stand on, by its number among the things of the plan, counted from 1.
  ball: u32,
  // How far the ground has risen out of the picture from above, from 0 to 1, and all that stands on it too.
  risen: f32,
  // How far its stays are sunk into the ground, from 0 to 1: where they stand in for others that are out by now, and where
  // the page has only just come.
  sunk: f32,
  // What the year does to all that grows there: how many leaves are out, how far they have turned, how young they are, and
  // how far grass has withered. Each is from 0 to 1.
  year: vec4f,
  // How large what its stays stand in for counts as, in metres. It is 0 where each stands for itself.
  stands_for: f32,
  // The adjacent survey's time and signed weight, used by the cover only. Other stays keep their exact lifetimes.
  beside_reached: i32,
  beside_share: f32,
}

const NEVER = 0xffffu;
const STEPS_ACROSS_MASK = 0xffffffu;

// Whether a stay is there at the date of the picture, right to the nanosecond.
fn is_there(stay: Stay, page: StaysPage) -> bool {
  let start = i32(stay.notches & 0xffff);
  let end = stay.notches >> 16;
  return start <= page.reached && (end == NEVER || page.reached < i32(end));
}

// Whether a stay is drawn by itself: it is there, it is large enough, and it lasts long enough to be watched.
fn is_drawn(stay: Stay, page: StaysPage) -> bool {
  return is_there(stay, page) && step_of_size(stay) >= page.least && stay.lasts >= page.shortest;
}

// How far a stay has come out by its size: 0 as it begins to, and 1 from twice that size on. It goes by the zoom alone, and
// never by the date.
fn large_enough(stay: Stay, page: StaysPage) -> f32 {
  return come_out_by_size(size_of(stay), page);
}

// The same for whatever is so large, in metres.
fn come_out_by_size(size: f32, page: StaysPage) -> f32 {
  return saturate(size * page.metre / page.comes_out - 1);
}

// What is sunk in full lies under the ground by so much of its height. So it is not seen where the ground falls away under
// it, and no two surfaces lie in one place.
const UNDER = 0.1;

// How far a stay has come out of the ground, which rises itself on the way in. What stands in for others goes back into it
// once they are out. It is a little less than 0 for what lies under it.
fn come_out(stay: Stay, page: StaysPage) -> f32 {
  return large_enough(stay, page) * page.risen * (1 - (1 + UNDER) * page.sunk);
}

// A stay that comes out by its size looks like itself once it has come so much of its way out.
const ITSELF_FROM = 1.0 / 4;

// How much a stay looks like itself, from 0 to 1. By the rest it looks like the ground that it comes out of. So nothing in
// the picture changes at once as it comes, or as it goes: not with the ground, not with its page, and not by its size.
fn like_itself(stay: Stay, page: StaysPage) -> f32 {
  let is_out = saturate(large_enough(stay, page) / ITSELF_FROM);
  return page.risen * max(0, 1 - (1 + UNDER) * page.sunk) * is_out;
}

fn step_of_size(stay: Stay) -> u32 {
  return (stay.turned >> 16) & 0xff;
}

// Its height or its width, whichever is larger, in metres. Eight steps double it.
fn size_of(stay: Stay) -> f32 {
  return exp2(f32(step_of_size(stay)) / 8 - 16);
}

// Which of the models of its page it is a copy of. 255 stands for one that has a shape of its own.
fn model_of(stay: Stay) -> u32 {
  return stay.across >> 24;
}

// How sure it is, by its place in the list of contract/lives.ts.
fn sureness_of(stay: Stay) -> u32 {
  return stay.up >> 24;
}

// A number from 0 to 1 that it has by chance, and keeps in every page and on every date.
fn chance_of(stay: Stay) -> f32 {
  return f32(stay.turned >> 24) / 255;
}

// How long it has been there, in seconds.
fn age_of(stay: Stay, page: StaysPage) -> f32 {
  return page.now - stay.began;
}

struct Placed {
  // Where it stands on the ground, in widths from the middle of the picture.
  foot: vec3f,
  // Its own axes, as the eye sees them: to its right, the way that it faces, and out from the ground. Each has the
  // length 1.
  axes: mat3x3f,
}

// Where a stay stands. Everything is counted from the place that lies near the middle of the picture, so it is as exact
// there as the numbers of a chip are, however close the eye comes and however large the ball is.
fn placed(stay: Stay, page: StaysPage) -> Placed {
  let steps = vec2u(stay.across, stay.up) & vec2u(STEPS_ACROSS_MASK);
  let angles = vec2f(vec2i(steps) - vec2i(page.near_steps)) * page.step;
  let way = way_on(page.face, page.near_on_face, angles, page.radius);
  let out = way.out;
  let high = height_of(stay, page);
  let right = normalize(cross(page.face[1], out));
  let ahead = cross(out, right);
  // Read as a number that may be less than 0, so it is half a turn either way at most. Chips are exact only there.
  let turn = f32(i32(stay.turned << 16) >> 16) * (3.1415927 / 32768);
  let faces = cos(turn) * ahead + sin(turn) * right;
  return Placed(page.near + way.moved + out * high, mat3x3f(cross(faces, out), faces, out));
}

// How high the ground under a stay lies over the height that its page counts from, in widths.
fn height_of(stay: Stay, page: StaysPage) -> f32 {
  return f32(stay.high & 0xffffff) / 512 * page.metre * page.risen;
}

// How high a point lies over the flat ground: that would be there if all of it lay as high as the middle of the picture.
// Both numbers in the sum are small, so nothing is lost, however large the ball is.
fn over_flat(point: vec3f, page: StaysPage) -> f32 {
  let out = normalize(page.face * vec3f(page.near_on_face, 1));
  let up = normalize(page.radius * out - page.near);
  return dot(point, up) + dot(point, point) / (2 * page.radius);
}

struct WayOn {
  // How far one place lies from the other, on a ball of that radius.
  moved: vec3f,
  // Out from the ground at the place that it leads to. Its length is 1.
  out: vec3f,
}

// The way from a place on a face of the cube, which is told by its two tangents, to the one that lies so much further to
// the right and up, in radians. The nearer the two are, the more exact it is.
fn way_on(face: mat3x3f, tangents: vec2f, angles: vec2f, radius: f32) -> WayOn {
  let further = on_face(angles, tangents);
  // The way from the middle of the ball to the first place, and from its end to that of the way to the second one.
  // Neither has the length 1.
  let start = face * vec3f(tangents, 1);
  let on = face * vec3f(further, 0);
  // How much longer the second way is than the first, both squared.
  let longer = dot(further, 2 * tangents + further);
  let squared = 1 + dot(tangents, tangents);
  let far = vec2f(sqrt(squared), sqrt(squared + longer));
  let moved = radius * (on / far.y - start * (longer / ((far.x + far.y) * far.x * far.y)));
  return WayOn(moved, (start + on) / far.y);
}

// How much further two tangents are once their angles have grown by so much. It is exact for the smallest angles, and
// holds up to a whole face.
fn on_face(angles: vec2f, tangents: vec2f) -> vec2f {
  let half = angles / 2;
  let square = half * half;
  // The tangent of half the angle, as a sum of powers over another.
  let part = half * (945 - 105 * square + square * square) / (945 - 420 * square + 15 * square * square);
  return 2 * part * (1 + tangents * tangents) / (1 - part * part - 2 * tangents * part);
}
