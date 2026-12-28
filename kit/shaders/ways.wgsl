// The lines along which things stand and go, as the rows of the crowds hold them. A shader that uses this binds that list by
// the name `rows`. `chip.ts` beside the shapes of the kit says what stands in it.

// So many of a file stand in one block, which takes two rows.
const A_BLOCK = 8u;

// A place on the line of a block, so many metres after the beginning of its stretch. Before the first corner and past the
// last one the line runs straight on.
fn on_line(block: u32, after: f32) -> vec3f {
  let about = rows[block];
  let corners = block + (about.y & 0xffff);
  let along = after + f32(about.y >> 16) / 64;
  var low = 0u;
  var high = ((about.x >> 16) & 0xff) - 1;
  while high - low > 1 {
    let middle = (low + high) / 2;
    if corner_at(corners, middle).w <= along { low = middle; } else { high = middle; }
  }
  let one = corner_at(corners, low);
  let next = corner_at(corners, high);
  return mix(one.xyz, next.xyz, (along - one.w) / max(next.w - one.w, 0.01));
}

// A corner of a stretch: to the right, ahead and up from the place of its stay, and how far along its corners it lies.
fn corner_at(first: u32, which: u32) -> vec4f {
  let row = rows[first + which / 2];
  let two = select(row.xy, row.zw, (which & 1) == 1);
  return vec4f(vec3f(vec3i(i32(two.x << 16), i32(two.x), i32(two.y << 16)) >> vec3u(16)) / 16, f32(two.y >> 16) / 64);
}

// A number of 32 bits by chance, for one of a file.
fn mixed(file: u32, one: u32) -> u32 {
  let state = (file * 65536 + one) * 747796405 + 2891336453;
  let word = ((state >> ((state >> 28) + 4)) ^ state) * 277803737;
  return (word >> 22) ^ word;
}
