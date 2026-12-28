// The shape of a ball that is flatter from pole to pole than across, because it spins fast. It is round in a room that is
// drawn out along its poles. So whoever asks where its ground lies asks there, as for any other ball.
//
// `pressed` is the way to its north pole. It is as long as the root of what the square of a length along the poles gains
// in that room. For a ball that is round it is 0, and then none of this changes anything.

// A way from the middle of the ball, or along its poles, as it goes in that room.
fn unpressed(way: vec3f, pressed: vec3f) -> vec3f {
  return way + dot(way, pressed) / (1 + sqrt(1 + dot(pressed, pressed))) * pressed;
}

// Which way is straight up from the ground under a point. The point is told by the way to it from the middle of the ball.
fn up_from(point: vec3f, pressed: vec3f) -> vec3f {
  return normalize(point + dot(point, pressed) * pressed);
}
