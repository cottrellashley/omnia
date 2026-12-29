// What a leaf is made like, for all leaves but those of broad trees: needles, fronds, blades of grass, moss, spines. Each is
// cut out of a square. `at.x` runs from its stalk at -1 to its tip at 1, and `at.y` across. The names of the outlines stand
// with `GROWTHS`. `kit/templates/crowd/outlines.ts` has the same outlines for whoever asks without the chip.

struct Shape {
  // How far the place lies inside the outline, in shares of the leaf. Outside it is less than 0.
  inside: f32,
  // Whether it is on a rib, from 0 to 1.
  rib: f32,
  // Which way it leans there, because a leaf is folded along its middle.
  leans: f32,
  // How far along its rib the place lies, and how far beside it, in half the length of a leaf.
  on_rib: vec2f,
}

fn outline_of(outline: u32, at: vec2f) -> Shape {
  let along = 0.5 + 0.5 * at.x;
  let across = abs(at.y);
  switch outline {
    case OUTLINE_A_TWIG_OF_NEEDLES: {
      // Needles on both sides, which lean ahead. They are shorter at both ends of the twig.
      let reach = min(1, min(0.3 + 3.2 * (1 - along), 0.45 + 6 * along));
      let cell = 17 * along - 5.5 * across;
      let beside = fract(cell) - 0.5;
      let is_there = cell > 0 && cell < 17.5;
      let needle = select(-1.0, min(0.24 * (0.23 - 0.1 * (across / reach) - abs(beside)), reach - across), is_there);
      let twig = min(0.04 - across, 0.93 - along);
      return Shape(max(needle, twig), saturate(1 - abs(beside) / 0.07), 4 * beside, vec2f(across, 0.1 * beside));
    }
    case OUTLINE_A_LEAFLET: {
      let wide = min(1, 0.3 + 5 * along) * pow(max(1 - along * along * along, 0), 0.7);
      return Shape(wide - across, saturate(1 - across / 0.09), sign(at.y), vec2f(1 + at.x, at.y));
    }
    case OUTLINE_A_COMB: {
      let reach = pow(max(1 - along, 0), 0.6) * min(1, 0.6 + 4 * along);
      let cell = 13 * along - 1.1 * across;
      let beside = fract(cell) - 0.5;
      let far = across / max(reach, 0.001);
      let lobe = select(-1.0, 0.3 * (0.47 * pow(max(1 - far * far, 0), 0.35) - abs(beside)), far < 1);
      let stalk = min(0.06 - across, 0.97 - along);
      let rib = max(1 - across / 0.05, 0.8 * (1 - abs(beside) / 0.06));
      return Shape(max(lobe, stalk), saturate(rib), 1.6 * beside, vec2f(across, 0.14 * beside));
    }
    case OUTLINE_GRASS: {
      return Shape(1 - 0.17 * along - across, saturate(1 - across / 0.1), 0.9 * at.y, vec2f(1 + at.x, at.y));
    }
    case OUTLINE_A_NEEDLE: {
      let wide = min(1, 0.5 + 6 * along) * pow(max(1 - along, 0), 0.6);
      return Shape(wide - across, saturate(1 - across / 0.16), 1.2 * at.y, vec2f(1 + at.x, at.y));
    }
    case OUTLINE_A_FAN: {
      let out = at + vec2f(0.3, 0);
      let far = length(out);
      let turn = abs(atan2(out.y, out.x));
      let notch = 1 - 0.34 * smoothstep(0.12, 0.01, turn);
      let edge = 1.08 * notch * (1 + 0.03 * sin(23 * turn));
      let blade = min(edge - far, 1.1 * (1.13 - turn) * far);
      let stalk = min(0.05 - across, -0.25 - at.x);
      return Shape(max(blade, stalk), 0, 0.3 * sin(9 * turn), vec2f(far, turn));
    }
    case OUTLINE_A_STAR: {
      let outer = points_of(9, at);
      let inner = points_of(7, 1.7 * vec2f(at.y, at.x) + vec2f(0.03, 0));
      let own = select(inner, outer, outer.x > inner.x);
      return Shape(max(own.x, 0.16 - length(at)), saturate(1 - abs(own.y) / 0.05), 5 * own.y, vec2f(length(at), own.y));
    }
    case OUTLINE_SPINES: {
      let far = length(at);
      let ray = (atan2(at.y, at.x) / 6.2831853 + 0.5) * 11;
      let own = floor(ray);
      let long = 0.66 + 0.34 * sin(7.3 * own + 1);
      let off = abs(ray - own - 0.5) * far * 0.571;
      let thorn = min(0.036 * (1.15 - far / long) - off, long - far);
      return Shape(max(thorn, 0.17 - far), 0, 0, at);
    }
    case OUTLINE_A_CUP: {
      let wide = 0.36 + 0.62 * smoothstep(0.2, 0.8, along);
      return Shape(min(wide - across, 1 - along - 0.09 * across * across), 0, 1.4 * at.y / wide, vec2f(1 + at.x, at.y));
    }
    case OUTLINE_A_TONGUE: {
      // Narrow at its stalk, and round at its end.
      let wide = smoothstep(-0.25, 0.6, along) * pow(max(1 - pow(along, 6.0), 0), 0.6);
      return Shape(wide - across, saturate(1 - across / 0.1), sign(at.y), vec2f(1.9 * (1 + at.x), 0.62 * at.y));
    }
    default: { return Shape(1 - max(abs(at.x), across), 0, 0, at); }
  }
}

// So many narrow leaves round a middle, each with a point: how far inside one of them this is, and how far beside its rib.
fn points_of(many: f32, at: vec2f) -> vec2f {
  let far = length(at);
  let beside = fract((atan2(at.y, at.x) / 6.2831853 + 0.5) * many) - 0.5;
  let off = beside * far * 6.2831853 / many;
  return vec2f(0.27 * pow(max(far * (1 - far) * 4, 0), 0.7) * (1.25 - 0.6 * far) - abs(off), off);
}
