// Boats, cars, lamps and people as the brightest lamp sees them, for the shadows that they throw.

@group(0) @binding(0) var<uniform> shade: Shade;
// The rest is bound as in files.wgsl.
@group(0) @binding(1) var<storage, read> goers: array<Goer>;
@group(0) @binding(2) var<storage, read> models: array<vec4u>;
@group(0) @binding(3) var<uniform> moment: Moment;

@vertex
fn throw_shadow(@builtin(vertex_index) at: u32, @builtin(instance_index) which: u32) -> @builtin(position) vec4f {
  let sort = sort_of_corner(at);
  let place = at & 0xffff;
  let goer = goer_of(sort, which);
  let kind = kind_of(goer, sort);
  if place / 6 >= kind.many { return vec4f(0); }
  let face = kind.first + ROWS_A_FACE * (place / 6);
  return drawn_for_lamp(part_of(goer, corner_of_goer(goer, kind, face, corner_of_face(place))), shade);
}
