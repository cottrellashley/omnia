// The faces of buildings as the brightest lamp sees them, for the shadows that they throw. Only how near each of them is to
// the lamp is kept.

@group(0) @binding(0) var<uniform> shade: Shade;
// The rest is bound as in buildings.wgsl.
@group(0) @binding(1) var<storage, read> stays: array<Stay>;
@group(0) @binding(2) var<storage, read> faces: array<Face>;
@group(0) @binding(3) var<storage, read> pages: array<StaysPage>;
@group(0) @binding(4) var<storage, read> page_of_piece: array<u32>;

// How many faces a piece of a shelf has room for.
override FACES_A_PIECE: u32;
// What stands on roofs comes out where something of this size does, in metres.
override SIZE_ON_ROOFS: f32;

@vertex
fn throw_shadow(@builtin(vertex_index) at: u32, @builtin(instance_index) face: u32) -> @builtin(position) vec4f {
  let page = pages[page_of_piece[face / FACES_A_PIECE]];
  let stay = stays[page.first + row_of(face)];
  // Whoever is not there at this date, or is too small, comes to nothing. So does what is thinner than a shadow is fine.
  if !is_drawn(stay, page) || sort_of(face) == ROD { return vec4f(0); }
  let built = built_by(stay.own, age_of(stay, page), stay.lasts);
  if built == 0 { return vec4f(0); }
  let standing = placed(stay, page);
  let site = building_site(stay, page, standing);
  if site == 0 { return vec4f(0); }
  // The corners go round the face, and a strip of two triangles takes the last two the other way about.
  let from_roof = corner_come_out(face, select(at, 5 - at, at > 1), come_out_by_size(SIZE_ON_ROOFS, page));
  let corner = grown_from_ground(from_roof, built * (site * come_out(stay, page)));
  return drawn_for_lamp(standing.foot + page.metre * (standing.axes * corner), shade);
}
