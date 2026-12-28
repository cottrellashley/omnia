// Lays the shadow of rings on the ball that they go round. It takes away from the light that is there already, a pixel at a
// time.

@group(0) @binding(4) var things: texture_2d<u32>;
@group(0) @binding(5) var depths: texture_depth_2d;

struct OnBall {
  @builtin(position) position: vec4f,
  @location(0) @interpolate(flat) which: u32,
}

@vertex
fn round_ball(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> OnBall {
  let box = sheets[which].box;
  let place = select(box.xy, box.zw, (vec2u(corner, corner >> 1) & vec2u(1)) == vec2u(1));
  return OnBall(vec4f(place / eye.reach, 0, 1), which);
}

@fragment
fn take(at: OnBall) -> @location(0) vec4f {
  let sheet = sheets[at.which];
  let pixel = vec2u(at.position.xy);
  if sheet.thing == 0 || (textureLoad(things, pixel, 0).r & (ON_GROUND - 1)) != sheet.thing { return vec4f(1); }
  let place = place_of(at.position.xy, eye);
  let toward = toward_at(textureLoad(depths, pixel, 0), eye);
  let looks = way_at(place, eye);
  let point = vec3f(place, 0) - toward * looks - sheet.middle;
  let up = up_from(point, sheet.pressed);
  let a_pixel = pixel_at(toward, eye);
  var taken = 0.0;
  for (var next = 0u; next < sheet.lamps.y; next += 1) {
    let lamp = lamps[sheet.lamps.x + next];
    let to_lamp = lamp.way - point;
    let far = length(to_lamp);
    // Where the lamp has gone down there is no light to take away.
    let day = smoothstep(-0.02, 0.06, dot(to_lamp, up) / far);
    let rise = dot(to_lamp, sheet.up) / far;
    // How far it is to the plane of the rings, on the way to the lamp.
    let onward = -dot(point, sheet.up) / rise;
    if day <= 0 || !(onward > 0) { continue; }
    let on = point + onward * to_lamp / far;
    let out = length(on) / sheet.radius;
    // How fast that grows as the place on the ball moves. Light that comes low over the rings draws it far out.
    let grows = on / length(on) - sheet.up * (dot(on, to_lamp) / (length(on) * far * rise));
    // So a pixel takes in a stretch of the rings, and the lamp has a size.
    let wide = (a_pixel * stretch(grows, up, looks) + 2 * onward * lamp.radius / far * length(grows)) / sheet.radius;
    var stopped = 0.0;
    for (var one = 0u; one < sheet.rings.y; one += 1) {
      let ring = rings[sheet.rings.x + one];
      let share = share_in(ring, out, wide);
      if share > 0 { stopped += share * (1 - exp(-thick_at(ring, out, wide) / abs(rise))); }
    }
    taken += day * min(stopped, 1) * max(max(lamp.gives.r, lamp.gives.g), lamp.gives.b);
  }
  return vec4f(vec3f(1 - sheet.shade * min(taken, 1)), 1);
}
