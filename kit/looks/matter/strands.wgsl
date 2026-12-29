// What is built from fine strands that lie side by side along y.

// The wall of a fibre of cotton, a bundle in leather, the inside of a hair. The recipe says in the field `wide` how wide one of
// the strands is, and the pattern is told in that width.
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

// A thread along y with bands across it, as the threads in skin and leather have them: its long molecules lie side by side,
// each a step further on than the last, and leave gaps in every step. The recipe says in the field `wide` how long a step is.
fn banded(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  if (abs(speck.facing.y) > 0.8) {
    // The ends of the molecules, where it was cut.
    let ends = mud(TURNED * vec3f(at.x, at.z, 2.5) / 0.026, pixel / 0.026);
    let shows = smoothstep(1.0, 0.35, pixel / 0.026);
    return Looked(stuff.wash * mix(0.72, 0.36 + 0.85 * smoothstep(0.03, 0.24, ends.x), shows), 0.7, speck.facing, stuff.glow + 0.18, 0);
  }
  let along = at.y + 3 * speck.same.x;
  let part = fract(along);
  let soft = 0.045 + 0.7 * pixel;
  let shows = smoothstep(0.55, 0.18, pixel);
  // It is thicker where nothing is missing.
  let thick = smoothstep(0.02 - soft, 0.02 + soft, part) * (1 - smoothstep(0.52 - soft, 0.52 + soft, part)) + smoothstep(1.02 - soft, 1.02 + soft, part);
  let start = exp(-pow((part - 0.02) / soft, 2.0)) + exp(-pow((part - 1.02) / soft, 2.0));
  let stop = exp(-pow((part - 0.52) / soft, 2.0));
  let lines = 0.5 + 0.5 * cos(TURN * 6 * along + 2 * sin(TURN * along));
  let strands = hills(vec3f(at.x, 0.06 * at.y, at.z) / 0.045, max(pixel / 0.045, 0.03));
  let tone = mix(0.70, 1.08, thick) * (1 + 0.14 * (lines - 0.5) * smoothstep(0.08, 0.025, pixel)) * (1 + 0.10 * strands.w);
  let lean = shows * vec3f(0.10 * strands.x, 0.34 * (stop - start), 0.10 * strands.z);
  return Looked(max(stuff.wash * mix(0.88, tone, shows), vec3f(0.002)), stuff.rough, normalize(speck.facing + lean), stuff.glow, 0);
}
