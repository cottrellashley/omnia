// Draws the marks of things: a point of light, and a thin ring round it. Both keep their size in the picture however far
// the thing is.

struct Mark {
  // Where the thing is, counted from the middle of the picture.
  at: vec3f,
  // How strong the ring is drawn.
  ring: f32,
  light: vec3f,
  // How strong the point is drawn.
  dot: f32,
}

@group(0) @binding(3) var<storage, read> marks: array<Mark>;

// How far the ring reaches from the middle, how wide it is, and how large the point is, all in widths of the picture.
override SIGN: f32;
override RING: f32;
override POINT: f32;

struct OnMark {
  @builtin(position) position: vec4f,
  // How far from the middle of the mark, in widths of the picture.
  @location(0) @interpolate(linear) aside: vec2f,
  @location(1) @interpolate(flat) mark: u32,
}

@vertex
fn square(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> OnMark {
  let side = vec2f(vec2u(corner, corner >> 1) & vec2u(1)) * 2 - 1;
  let aside = side * SIGN;
  // A mark that lies on the ground of a globe stands a little over it, or half of it would lie in the ground.
  var position = in_picture(marks[which].at + vec3f(0, 0, SIGN), eye);
  // It is the place of the thing itself that counts, and not that of the mark which stands before it.
  let middle = marks[which].at.xy / (1 - eye.perspective * marks[which].at.z);
  // The eye sees a mark from right in front, so all four corners lie equally far off. That way is taken out here. In the
  // numbers of a chip a galaxy would lie so far away that the corners of its mark no longer hold together. A mark over a
  // ground may stand nearer than the picture can tell, and is as near then as anything in it.
  let in_front = position.w > 0;
  position = vec4f((middle + aside) / eye.reach, select(-1, min(position.z / position.w, 1), in_front), 1);
  return OnMark(position, aside, which);
}

@fragment
fn draw(seen: OnMark) -> @location(0) vec4f {
  let mark = marks[seen.mark];
  let pixel = pixel_at(0, eye);
  let far = length(seen.aside);
  let dot = mark.dot * saturate((max(POINT, 0.7 * pixel) - far) / pixel + 0.5);
  // All of the ring lies within the reach of the sign, so it never comes in or goes at once at the edge of the picture.
  let outer = SIGN - pixel / 2;
  let inner = outer - max(RING, pixel);
  let on_ring = saturate((outer - far) / pixel + 0.5) * saturate((far - inner) / pixel + 0.5);
  let ring = mark.ring * on_ring * min(RING / pixel, 1);
  // The point shines, and hides what lies behind it. The ring only lies over it.
  return left_of(seen.position) * vec4f(mark.light * dot + mix(mark.light, vec3f(0.6), 0.35) * 0.6 * ring, dot + 0.4 * ring);
}
