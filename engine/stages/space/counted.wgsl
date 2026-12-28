// Counts the points of a picture. For each eighth it says how many come before its own, and at the end how many squares are
// to be drawn. So all of them are drawn in one go, always in the same order.

struct Squares {
  corners: u32,
  points: u32,
  first_corner: u32,
  first_point: u32,
}

@group(0) @binding(0) var<storage, read> seen_in: array<u32>;
@group(0) @binding(1) var<storage, read_write> before: array<u32>;
@group(0) @binding(2) var<storage, read_write> squares: Squares;
@group(0) @binding(3) var<uniform> lens: Lens;

const COUNTERS = 128;
var<workgroup> sums: array<u32, COUNTERS>;

@compute @workgroup_size(COUNTERS)
fn count(@builtin(local_invocation_index) one: u32) {
  // Each counts a stretch of its own, and then what all those before it have found.
  let long = (lens.eighths + COUNTERS - 1) / COUNTERS;
  let first = min(one * long, lens.eighths);
  let last = min(first + long, lens.eighths);
  var sum = 0u;
  for (var at = first; at < last; at += 1) { sum += seen_in[at]; }
  sums[one] = sum;
  workgroupBarrier();
  sum = 0;
  for (var other = 0u; other < one; other += 1) { sum += sums[other]; }
  for (var at = first; at < last; at += 1) {
    before[at] = sum;
    sum += seen_in[at];
  }
  if (one == COUNTERS - 1) { squares = Squares(4, sum, 0, 0); }
}
