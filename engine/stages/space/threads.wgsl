// Works out once where the threads, the knots and the sheets of the grid lie that all webs are parts of. The cube can be laid
// beside itself in every direction without a seam, because the grid comes again after as many empty places as the cube holds.

// The way to the nearest thread, where 1 is half of an empty place, and how much gas there is in that thread.
@group(0) @binding(0) var threads: texture_storage_3d<rgba8snorm, write>;
// How near a knot is, how near a sheet is, and how much has come together in the thread.
@group(0) @binding(1) var knots: texture_storage_3d<rgba8snorm, write>;
// The cubes are worked out in pieces, a few at a time. Here the one begins whose turn it is.
@group(0) @binding(2) var<uniform> piece: vec3u;

// Beyond this a thread does not count, in empty places. The way to one further off may lead to another at the next pixel.
const IN_THREAD = 0.16;
const IN_KNOT = 0.09;
const IN_SHEET = 0.06;

// So many of the nearest empty places are tried. Of a thousand places, 995 find the thread next to them among these, and
// with one less 990 do.
const TRIED = 6;
var<private> near: array<Empty, TRIED>;

@compute @workgroup_size(4, 4, 4)
fn fill(@builtin(global_invocation_id) here: vec3u) {
  let at = piece + here;
  look_round((vec3f(at) + 0.5) / vec3f(textureDimensions(threads)) * f32(AGAIN));
  // The shortest way to where three empty places are equally far, to where four are, and to where two are.
  var thread = vec4f(1, 1, 1, 0);
  var knot = vec4f(1, 1, 1, 0);
  var sheet = vec4f(1, 1, 1, 0);
  for (var i = 0; i < TRIED - 1; i += 1) {
    for (var j = i + 1; j < TRIED; j += 1) {
      let a = near[j].way - near[i].way;
      let far_a = (near[j].square - near[i].square) / 2;
      let two = near[i].left + near[j].left;
      sheet = nearer(sheet, far_a / dot(a, a) * a, i, two / 2);
      for (var k = j + 1; k < TRIED; k += 1) {
        let b = near[k].way - near[i].way;
        let far_b = (near[k].square - near[i].square) / 2;
        let flat_to = cross(a, b);
        let on_both = far_a * cross(b, flat_to) + far_b * cross(flat_to, a);
        let three = two + near[k].left;
        thread = nearer(thread, on_both / dot(flat_to, flat_to), i, three / 3);
        for (var l = k + 1; l < TRIED; l += 1) {
          let c = near[l].way - near[i].way;
          let far_c = (near[l].square - near[i].square) / 2;
          let on_all = far_a * cross(b, c) + far_b * cross(c, a) + far_c * flat_to;
          knot = nearer(knot, on_all / dot(flat_to, c), i, (three + near[l].left) / 4);
        }
      }
    }
  }
  textureStore(threads, at, vec4f(clamp(2 * thread.xyz, vec3f(-1), vec3f(1)), counted(thread, IN_THREAD)));
  textureStore(knots, at, vec4f(counted(knot, IN_KNOT), counted(sheet, IN_SHEET), thread.w, 1));
}

// Finds the nearest empty places, from the nearest on.
fn look_round(place: vec3f) {
  for (var one = 0; one < TRIED; one += 1) { near[one].square = 1e9; }
  let cube = vec3i(floor(place));
  for (var one = 0; one < 27; one += 1) {
    var other = empty_in(cube + vec3i(one % 3, (one / 3) % 3, one / 9) - 1, place);
    for (var among = 0; among < TRIED; among += 1) {
      if (other.square < near[among].square) {
        let further = near[among];
        near[among] = other;
        other = further;
      }
    }
  }
}

// The nearer of two spots: the one before, and another one where some empty places are as far as the first of them. That is
// none where yet another empty place is nearer. The last number says how much has come together there.
fn nearer(before: vec4f, way: vec3f, first: i32, mean: f32) -> vec4f {
  if (dot(way, way) >= dot(before.xyz, before.xyz)) { return before; }
  let least = near[first].square - 2 * dot(way, near[first].way) - 1e-4;
  for (var one = 0; one < TRIED; one += 1) {
    if (near[one].square - 2 * dot(way, near[one].way) < least) { return before; }
  }
  return vec4f(way, full_of(mean));
}

fn counted(spot: vec4f, reach: f32) -> f32 {
  return spot.w * exp(-dot(spot.xyz, spot.xyz) / (2 * reach * reach));
}
