// What stands on the ground or goes over it by the many, as the chip holds it. `chip.ts` beside the shapes of the kit says
// what stands in a row. A shader that uses this binds the list by the name `rows`, and `LIVES` with it.

struct Tree {
  // The row of its stay in the table of the page, and what it is, by its place in the list of crowds.
  row: u32,
  sort: u32,
  // Where it stands from the place of its stay: to the right, ahead and up, in metres.
  at: vec3f,
  high: f32,
  wide: f32,
  chance: u32,
}

fn tree_in(row: vec4u) -> Tree {
  return Tree(
    row.y & 0x1ff,
    (row.y >> 9) & 0x7f,
    vec3f(vec3i(i32(row.x << 16), i32(row.x), i32(row.y)) >> vec3u(16)) / 16,
    f32(row.z & 0xffff) / 64,
    f32(row.z >> 16) / 64,
    row.w,
  );
}

// Where something lies that is told from the place of a stay, in metres. The ground falls away to every side, and it is as
// high as it has risen out of the picture from above.
fn from_stay(standing: Placed, at: vec3f, page: StaysPage) -> vec3f {
  let far = at.xy * page.metre;
  let high = at.z * page.metre * page.risen - dot(far, far) / (2 * page.radius);
  return standing.foot + standing.axes * vec3f(far, high);
}

// One of 256 shares from 0 to 1, out of a number that something has by chance. There are four of them in it.
fn share_of(chance: u32, which: u32) -> f32 {
  return f32((chance >> (8 * which)) & 0xff) / 255;
}
