// What is built from fine strands that lie side by side along y: the wall of a fibre of cotton, a bundle in leather, the inside
// of a hair. The recipe says in the field `wide` how wide one of them is.
//
// The pattern is told in widths of a strand.

// Where the strands have been cut across: how far a place is from the rim of one of them, and three chances of it.
fn stranded(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  let facing = speck.facing;
  let broad = hills(TURNED * at / vec3f(23.0, 23.0, 23.0) + 3, pixel / 23.0);
  if (abs(facing.y) > 0.72) {
    // They are cut across there.
    let shows = smoothstep(1.1, 0.35, pixel);
    let ends = mud(TURNED * vec3f(at.x, at.z, 5.5) / 1.05, pixel / 1.05);
    let rim = smoothstep(0.03, 0.20, ends.x);
    let tone = mix(0.92, mix(0.42, 0.90 + 0.42 * ends.z, rim), shows) * (1 + 0.14 * broad.w);
    // Light comes along the strands from inside.
    return Looked(max(stuff.wash * tone, vec3f(0.002)), 0.75, facing, stuff.glow + 0.16, 0);
  }
  // How far a place lies across them. On a side that falls away they go on downward, from the crest, which lies where z is 0.
  let aside = length(facing.xy);
  let over = at.x - select(0.0, 0.8 * at.z * facing.x / max(aside, 1e-4), aside > 0.02) + 2.5 * broad.w;
  let along = at.y / 34 + 0.12 * broad.x;
  let shows = smoothstep(1.1, 0.40, pixel);
  let strand = strand_at(over, along, max(pixel, 0.02), 61);
  let bundle = hills(vec3f(over / 6.5, along * 1.4, 2.5), max(pixel / 6.5, 0.02));
  let tone = mix(1.0, (0.50 + 0.66 * strand.high) * (0.84 + 0.32 * strand.own.z), shows) * (1 + 0.20 * bundle.w + 0.08 * broad.w);
  let across = normalize(cross(vec3f(0, 1, 0), facing) + vec3f(1e-5, 0, 0));
  let lean = shows * 0.78 * strand.side * abs(strand.side) * step(0.01, strand.high) - 0.10 * bundle.x;
  return Looked(max(stuff.wash * tone, vec3f(0.002)), stuff.rough, normalize(facing + lean * across), stuff.glow, 0);
}
