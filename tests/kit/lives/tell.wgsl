// Draws one pixel for each stay that is drawn by itself, and writes into it what the chip has found out about it.

@group(0) @binding(0) var<storage, read> stays: array<Stay>;
@group(0) @binding(1) var<storage, read> pages: array<StaysPage>;

override ACROSS: f32;
override DOWN: f32;

struct Told {
  @builtin(position) pixel: vec4f,
  @location(0) @interpolate(flat) first: vec4u,
  @location(1) @interpolate(flat) last: vec4u,
}

fn told(at: u32, row: u32, first: vec4u, last: vec4u) -> Told {
  let page = pages[row];
  if at >= page.many || !is_drawn(stays[page.first + at], page) {
    return Told(vec4f(2, 2, 2, 1), vec4u(0), vec4u(0));
  }
  let place = (vec2f(f32(at), f32(row)) + 0.5) / vec2f(ACROSS, DOWN);
  return Told(vec4f(place * vec2f(2, -2) + vec2f(-1, 1), 0, 1), first, last);
}

@vertex
fn who_and_where(@builtin(vertex_index) at: u32, @builtin(instance_index) row: u32) -> Told {
  let page = pages[row];
  let stay = stays[page.first + at];
  let chosen = vec4u(at + 1, page.ball, model_of(stay), sureness_of(stay));
  let numbers = vec4f(size_of(stay), come_out(stay, page), age_of(stay, page), chance_of(stay));
  let foot = placed(stay, page).foot;
  // Two halves in one word leave room for the place.
  let whole = chosen.x | (chosen.y << 10) | (chosen.z << 16) | (chosen.w << 24);
  return told(at, row, vec4u(whole, bitcast<vec3u>(foot)), bitcast<vec4u>(numbers));
}

@vertex
fn how_it_is_turned(@builtin(vertex_index) at: u32, @builtin(instance_index) row: u32) -> Told {
  let page = pages[row];
  let axes = placed(stays[page.first + at], page).axes;
  // The first axis follows from the two others: it has to lie square to both.
  let square = dot(axes[0], cross(axes[1], axes[2]));
  return told(at, row, vec4u(at + 1, bitcast<vec3u>(axes[1])), vec4u(bitcast<vec3u>(axes[2]), bitcast<u32>(square)));
}

struct Written {
  @location(0) first: vec4u,
  @location(1) last: vec4u,
}

@fragment
fn write(told: Told) -> Written {
  return Written(told.first, told.last);
}
