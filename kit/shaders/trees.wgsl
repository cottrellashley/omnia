// How a tree stands, and any other plant, for whoever draws it or its shadow. It needs `LIVES` and `CROWDS`. What each of
// them looks like stands in `PLANTS`.

struct Grown {
  // Where its stem comes out of the ground, where the middle of its crown is, and where its stem ends, in widths from the
  // middle of the picture.
  foot: vec3f,
  middle: vec3f,
  top: vec3f,
  // Half as wide as its crown is, and half as high, in metres.
  half: f32,
  half_high: f32,
}

// The third byte left for the drawing of a stay, as in kit/templates/crowd/packed.ts.
fn canopy_of(stay: Stay) -> u32 {
  return (stay.own >> 8) & 0xff;
}

// A tree comes out of the ground as large things do, and grows to its size as the view goes nearer.
fn grown_of(tree: Tree, plant: Plant, stay: Stay, page: StaysPage) -> Grown {
  let standing = placed(stay, page);
  var much = max(0, come_out(stay, page));
  // A dense wood comes into focus over several heights. Its emergent trees reach their full size first,
  // smaller crowns fill the gaps later. The same shape casts the shadow and carries the leaves.
  if canopy_of(stay) != 0 {
    let size = size_of(stay) * page.metre / page.comes_out;
    let top = f32(canopy_of(stay) - 1u) / 254;
    let last = mix(3.8, 1.9, 0.4 * top + 0.6 * share_of(tree.chance, 0));
    much *= saturate(size / last);
  }
  let foot = from_stay(standing, tree.at, page);
  // Apply the same site test to the crown, leaves, trunk and their shadows.
  // It affects generated woods alone. A cliff cannot acquire a forest when
  // the close view stops matching its colours to the wider picture.
  if much>0 && survey_grid.show_under>0 && f32(page.ball)==survey_grid.thing && sureness_of(stay)==5u {
    let axes = mat3x3f(survey_grid.x,survey_grid.y,survey_grid.z);
    let own = normalize(foot-survey_grid.middle)*axes;
    let ground = relief_at(own);
    let grade = max(length(ground.shape.xy),length(ground.broad));
    let treeline = mix(0.00056,0.00006,smoothstep(0.36,0.98,abs(own.z)));
    let stone = smoothstep(treeline-0.000056,treeline+0.000044,ground.shape.z/survey_grid.metres);
    let slope = smoothstep(0.08,0.68,grade);
    let clearing = max(stone, slope*(1-(1-slope)*0.16));
    let chance = share_of(tree.chance,2);
    let room = 1-ground.weight*max(clearing,0.64*smoothstep(0.10,0.42,grade));
    much *= smoothstep(0,0.14,room-0.86*chance);
  }
  let half = much * tree.wide / 2;
  let high = much * tree.high;
  let half_high = clamp(plant.crown.x * high, plant.crown.y * half, plant.crown.z * half);
  let up = max(high - plant.middle.x * half_high, plant.middle.y * half);
  let middle = foot + standing.axes[2] * (up * page.metre);
  return Grown(foot, middle, middle + standing.axes[2] * (plant.stem * half_high * page.metre), half, half_high);
}

// How much longer than wide a crown is, to whoever sees it aslant. `down` is how much of the way goes down, from 0 to 1.
fn stretched(grown: Grown, down: f32) -> f32 {
  let long = grown.half_high / max(grown.half, 0.001);
  return sqrt(long * long * (1 - down * down) + down * down);
}

// A tree that is so close that its leaves are drawn one by one. All its lengths are in widths.
struct CloseTree {
  middle: vec3f,
  half: f32,
  colour: vec3f,
  long: f32,
  // Which of the pictures of crowns it is, in the ninth bit whether that is seen from behind, and after that which plant.
  which: u32,
  // The thing that it stands on, and its number by chance.
  thing: u32,
  chance: u32,
  // How many of its leaves have come out, from 0 to 1.
  out: f32,
  // How much of the light of the lamps falls on the ground round its stem.
  lamps: f32,
  // How many of its leaves have fallen, or are still to come out, from 0 to 1.
  gone: f32,
}

// How much of that light reaches a leaf, which lies so high in its crown, from -1 to 1. The lamps of a street hang lower than
// most crowns reach, so those are lit from below and from the side.
fn from_below(high: f32) -> f32 {
  return mix(0.12, 0.95, smoothstep(0.55, -0.75, high));
}

// How many of the leaves of a crown are drawn by themselves, from 0 to 1, where it is so many pixels wide. The picture of a
// crown has 256 of them. So its leaves come out as it would begin to blur. Leaves along a stalk are few and thin, and come
// out before that.
fn in_leaves(pixels: f32, plant: Plant) -> f32 {
  let begins = select(280.0, 170.0, is_spray(plant));
  return saturate((pixels - begins) / (begins / 2));
}

// The picture of a crown reaches further than the crown, to every side. `crowns.wgsl` has the same number.
const REACHES = 1.15;

// Which of the pictures shows a tree.
fn picture_of(tree: Tree, plant: Plant) -> u32 {
  return plant.pictures.x + (tree.chance >> 24) % plant.pictures.y;
}

// Whether its leaves lie along stalks and not in clumps. `sprays.wgsl` says where they are then.
fn is_spray(plant: Plant) -> bool {
  return plant.lies != IN_CLUMPS;
}

// How much of a pixel the leaves of a crown have to cover before its picture shows there. The ends of a tuft of grass are so
// thin that they would never do that from afar, and the tuft would shrink to an egg.
fn least_of(plant: Plant) -> f32 {
  return select(0.5, 0.26, plant.lies == AS_BLADES);
}

const BARK = vec3f(0.085, 0.068, 0.052);
// Thin twigs are a little greyer than the bark of a stem.
const TWIG = vec3f(0.084, 0.072, 0.061);
// What a leaf turns to in autumn.
const YELLOW = vec3f(0.34, 0.235, 0.038);
const ORANGE = vec3f(0.29, 0.125, 0.024);
const RED = vec3f(0.19, 0.046, 0.026);
const BROWN = vec3f(0.155, 0.092, 0.042);
const STRAW = vec3f(0.33, 0.265, 0.125);

// What a tree is like at the date of the picture.
struct InYear {
  // How many of its leaves have fallen, or are still to come out, from 0 to 1.
  gone: f32,
  // The colour of those that it has.
  colour: vec3f,
}

// One tree is ahead of another in autumn and behind it in spring, by so much of the time that it takes all of them.
const APART = 0.7;

fn in_year(tree: Tree, plant: Plant, stay: Stay, page: StaysPage) -> InYear {
  // One tree is lighter than another, and one is a little warmer.
  let warm = 0.22 * (share_of(tree.chance, 2) - 0.5);
  var own = mix(0.8, 1.25, share_of(tree.chance, 1)) * vec3f(1 + warm, 1, 1 - 0.6 * warm);
  if canopy_of(stay) != 0 {
    // Cool greens in the hollows, warmer leaves on the exposed crowns.
    let top = f32(canopy_of(stay) - 1u) / 254;
    own *= mix(vec3f(0.58, 0.86, 1.45), vec3f(1.65, 1.48, 0.88), top);
  }
  if plant.autumn == AUTUMN_STRAW {
    // Grass keeps its blades, and they dry.
    let dry = saturate(1.4 * page.year.w - 0.4 * share_of(tree.chance, 0));
    return InYear(0, mix(mix(plant.green, plant.young, 0.5 * page.year.z), STRAW, dry) * own);
  }
  let early = f32((tree.chance * 2654435769u) >> 24) / 255;
  // Needles and the leaves of palms and ferns stay for years.
  let gone = plant.sheds * (1 - saturate(page.year.x * (1 + APART) - APART * early));
  let turned = plant.sheds * saturate(page.year.y * (1 + APART) - APART * (1 - early));
  let green = mix(plant.green, plant.young, page.year.z);
  let last = select(autumn_of(tree, plant), YELLOW, plant.autumn == AUTUMN_YELLOW);
  return InYear(gone, mix(green, last, turned) * own);
}

// Ashes and locusts turn yellow. Maples and planes glow in all the colours, and oaks and elms are brown more often.
fn autumn_of(tree: Tree, plant: Plant) -> vec3f {
  let dice = f32((tree.chance * 1540483477u) >> 24) / 255;
  let sort = sort_of_leaf(tree.chance);
  if sort == FEATHERED { return mix(YELLOW, 0.8 * YELLOW + 0.2 * plant.young, dice); }
  let brown = select(0.25, 0.6, sort == PLAIN);
  if dice < brown { return mix(BROWN, ORANGE, 0.5 * dice / brown); }
  let rest = (dice - brown) / (1 - brown);
  return mix(mix(YELLOW, ORANGE, saturate(2 * rest)), RED, saturate(2 * rest - 1));
}

// Leaves with one blade that runs to a point, leaves with lobes, and leaves made of many small ones along a stalk.
const PLAIN = 0u;
const LOBED = 1u;
const FEATHERED = 2u;

fn sort_of_leaf(chance: u32) -> u32 {
  return (chance >> 9) % 3;
}

// Which of its outlines the leaves of a plant have.
fn outline_for(plant: Plant, chance: u32) -> u32 {
  return plant.outlines[(chance >> 9) % plant.outlines.w];
}

// How much of a pixel leaves cover that are still there. `covers` is how much they do in summer, and `falls` which share of
// all leaves is gone before those. Where a pixel holds many leaves they go one by one, and `many` says how many those are:
// from nearly 0 for one alone, up to 1.
fn still_there(covers: f32, falls: f32, gone: f32, many: f32) -> f32 {
  return covers * saturate((falls - gone * (1 + many)) / many + 1);
}

// How many leaves a pixel holds of a crown that is so many pixels wide, as `still_there` counts them.
fn leaves_in_a_pixel(pixels: f32) -> f32 {
  let few = 50 / max(pixels, 1);
  return clamp(few * sqrt(few), 0.03, 1);
}

// How light bark is beside its middle colour: long ridges with dark furrows between them. `around` and `high` are metres.
// It fades where a ridge is hardly wider than a pixel.
fn furrows(around: f32, high: f32, own: f32) -> f32 {
  let place = vec2f(around / 0.045 + 0.9 * wave(high * 2.3 + own), high / 0.22);
  let fine = max(length(vec2f(dpdx(place.x), dpdy(place.x))), length(vec2f(dpdx(place.y), dpdy(place.y))));
  let ridge = wave(place.x + own) * 0.5 + 0.5;
  let broken = wave(place.y + 7 * floor(place.x + own)) * 0.5 + 0.5;
  let light = mix(0.55, 1.5, smoothstep(0.15, 0.7, ridge) * mix(0.7, 1, broken));
  return mix(light, 1.1, smoothstep(0.25, 0.7, fine));
}

// How light the bark of a plant is there, beside its middle colour, and how far the surface leans to the right there.
fn bark_of(bark: u32, around: f32, high: f32, own: f32) -> vec2f {
  let ridges = furrows(around, high, own);
  let pixel = max(length(vec2f(dpdx(around), dpdy(around))), length(vec2f(dpdx(high), dpdy(high))));
  switch bark {
    case BARK_RINGS: {
      // Each ring is where a leaf has been. Its upper edge is dark.
      let ring = high / 0.11 + 0.12 * wave(around * 5 + own);
      let edge = smoothstep(0.0, 0.22, fract(ring)) * mix(1.15, 0.85, fract(ring));
      return vec2f(mix(mix(0.55, 1.2, edge), 1, smoothstep(0.02, 0.06, pixel)), 0);
    }
    case BARK_SCALES: {
      // The scars of leaves, higher than wide, in rows that slant both ways.
      let place = vec2f(around / 0.075, high / 0.13);
      let slants = fract(vec2f(place.x + place.y, place.y - place.x)) - 0.5;
      let far = max(abs(slants.x), abs(slants.y)) * 2;
      let scar = 1 - smoothstep(0.1, 0.22, length(slants - vec2f(0.12)));
      let light = mix(1.2, 0.45, smoothstep(0.72, 0.96, far)) - 0.35 * scar;
      let gone = smoothstep(0.012, 0.04, pixel);
      return vec2f(mix(light, 0.95, gone), 0.9 * (slants.x - slants.y) * (1 - gone));
    }
    case BARK_RIBS: {
      // Ribs from top to bottom, with a knot where the branches leave.
      let turn = 6.2831853 * around / 0.05;
      let knot = smoothstep(0.03, 0.0, abs(fract(high / 0.42) - 0.5) * 0.42);
      let gone = smoothstep(0.012, 0.035, pixel);
      return vec2f(mix(1 + 0.32 * cos(turn) - 0.4 * knot, 0.95, gone), 0.6 * sin(turn) * (1 - gone));
    }
    case BARK_FELT: {
      let hair = wave(around / 0.018 + 0.6 * wave(high * 4 + own)) * wave(high / 0.09 + around * 31);
      return vec2f(mix(1 + 0.45 * hair, 0.97, smoothstep(0.006, 0.02, pixel)), 0);
    }
    default: { return vec2f(ridges, 0); }
  }
}

// A line that goes up and down between -1 and 1 without ever doing the same again soon.
fn wave(at: f32) -> f32 {
  return 0.6 * sin(at * 6.2831853) + 0.4 * sin(at * 2.6 + 1.3);
}
