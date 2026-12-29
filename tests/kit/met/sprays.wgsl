// Tells where the leaves and the stalks of a crown are for whoever draws them, and how the outline of a leaf runs, so that a
// test can hold the same rules in the kit against it.

@group(0) @binding(0) var<storage, read_write> told: array<f32>;

override CROWN: u32 = 0;
override OUTLINE: u32 = 0;

// So many numbers for each leaf, and for each stalk. The last of them says whether it is there.
const NUMBERS = 12u;

// The leaves of a crown, packed and unpacked again: where each is, which way it points, which way it looks and how large it is.
@compute @workgroup_size(64)
fn leaves(@builtin(global_invocation_id) at: vec3u) {
  let growth = growth_in(CROWN);
  if at.x >= growth.stalks * growth.leaves { return; }
  let leaf = leaf_on_spray(CROWN, at.x, growth);
  if !leaf.is_there { return; }
  let seen = leaf_told(told_leaf(leaf, growth), growth);
  tell(at.x, 0, seen.place);
  tell(at.x, 3, seen.points);
  tell(at.x, 6, seen.faces);
  tell(at.x, 9, vec3f(seen.half, 1));
}

// The stalks of a crown, packed and unpacked again: where each starts, bends and ends, and how wide it is. The last number is
// 2 for one that ends round.
@compute @workgroup_size(64)
fn stalks(@builtin(global_invocation_id) at: vec3u) {
  let growth = growth_in(CROWN);
  if at.x >= stalks_of(growth) { return; }
  let packed = told_stalk(stalk_of(CROWN, at.x, growth), growth);
  let strip = strip_told(packed);
  tell(at.x, 0, strip.starts);
  tell(at.x, 3, strip.bends);
  tell(at.x, 6, strip.ends);
  tell(at.x, 9, vec3f(strip.wide, 1 + f32(packed.places[4] >> 16)));
}

fn tell(which: u32, first: u32, numbers: vec3f) {
  for (var own = 0u; own < 3; own += 1) { told[NUMBERS * which + first + own] = numbers[own]; }
}

// How far inside an outline each place of a grid lies, from one corner of its square on.
const SIDE = 64u;

@compute @workgroup_size(8, 8)
fn outline(@builtin(global_invocation_id) at: vec3u) {
  told[at.y * SIDE + at.x] = outline_of(OUTLINE, (vec2f(at.xy) + 0.5) / f32(SIDE) * 2 - 1).inside;
}
