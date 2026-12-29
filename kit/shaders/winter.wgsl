// The winter on a ground that is seen from close by. Snow lies there, and ice on its water, on the same days and at the same
// places as in the picture of the globe over it. For both go by the numbers of that picture, and by the rule in `by-date.wgsl`.
//
// A shader that uses it needs that one, `LIVING`, `LAID`, `EYE`, the noise and the cube as well, and binds a `Winter` by the
// name `winter`. `engine/shared/winter.ts` writes it.

struct Winter {
  // The axes of the ball that the ground lies on, as the eye sees them.
  axes: mat3x3f,
  // Those of the face of its cube that the ground lies on: to the right, up, and out through its middle.
  face: mat3x3f,
  // The middle of the ball, counted from the middle of the picture.
  middle: vec3f,
  // Its number among the things of the plan, counted from 1. It is 0 while nothing is white in the picture.
  ball: u32,
  dated: Dated,
  // The numbers of snow stand at the corners between the squares of that face. This is the first corner, counted from the
  // left and the bottom of the face, and how many squares a face has each way.
  first: vec2f,
  squares: f32,
  // The sine of the highest that the lamp ever stands over the equator.
  highest: f32,
  // SNOW_ACROSS numbers each way, by rows from the bottom up, from 0 to 1.
  numbers: array<vec4f, 7>,
}
const SNOW_ACROSS = 5u;

// How much snow lies at a point of the picture, from 0 to 1, and how much of open water there is ice. `pixel`: how wide a
// pixel is there, in widths of the picture.
//
// Where no summer melts the snow, the ground is told as one of ice. What is bare there stays bare in winter as well.
fn snow_lies(point: vec3f, pixel: f32) -> f32 {
  let out = point - winter.middle;
  let radius = length(out);
  let own = out / radius * winter.axes;
  let number = number_of_snow(out);
  let stays = 2 * number - 1 + SNOW_COLDER * winter.dated.ice - winter.highest * min(1, 12 * abs(own.z));
  return (1 - smoothstep(0, 0.04, stays)) * snow_on_land(number, own, pixel / radius, winter.dated);
}

fn ice_lies(point: vec3f, pixel: f32) -> f32 {
  let out = point - winter.middle;
  let radius = length(out);
  return ice_on_water(number_of_snow(out), out / radius * winter.axes, pixel / radius, winter.dated);
}

// The number of snow that way out of the ball. Between four corners it goes over from one to the next.
fn number_of_snow(out: vec3f) -> f32 {
  let on = out * winter.face;
  let most = f32(SNOW_ACROSS - 1);
  let at = clamp(across(on.xy / on.z) * winter.squares - winter.first, vec2f(0), vec2f(most));
  let square = min(floor(at), vec2f(most - 1));
  let past = at - square;
  let corner = u32(square.y) * SNOW_ACROSS + u32(square.x);
  let below = mix(number_at(corner), number_at(corner + 1), past.x);
  let above = mix(number_at(corner + SNOW_ACROSS), number_at(corner + SNOW_ACROSS + 1), past.x);
  return mix(below, above, past.y);
}

fn number_at(corner: u32) -> f32 {
  return winter.numbers[corner / 4][corner % 4];
}
