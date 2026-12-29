// The ground of a picture at its date: how much snow and ice lies there, how green it is, how deep its water is, and how its
// lamps shine. All of that follows from four numbers of a place, which `contract/ground-by-date.ts` explains, and from what
// `Dated` says of the date. A shader that uses it needs the noise and `living.wgsl` as well.

// What the date does to a ground.
struct Dated {
  // The way to its brightest lamp, along its own axes.
  lamp: vec3f,
  // How many of its lamps are lit by night, as a share.
  lit: f32,
  // The sine of how high that lamp stands over the equator, to the north, and that of a quarter of its round before.
  season: vec2f,
  // How far the rounds pass too fast to be followed, from 0 to 1. At 1 all of a round is seen at once.
  evened: f32,
  // How much of the most ice lies on it, as a share.
  ice: f32,
  // How many metres its sea stands over where the picture has it.
  sea: f32,
}

// Leaves follow the lamp a twelfth of a round later, snow a ninth, and ice on water five parts in 24. These are the cosine and
// the sine of those angles, so together with the two numbers of a season they give the height that the lamp had then.
const LEAF_LAGS = vec2f(0.8660254, 0.5);
const SNOW_LAGS = vec2f(0.7660444, 0.6427876);
const ICE_LAGS = vec2f(0.2588190, 0.9659258);

// How high the lamp stood, toward the pole on the side of a place. `north`: the sine of its latitude. Close to the equator
// the one side goes over into the other.
fn lamp_stood(dated: Dated, lags: vec2f, north: f32) -> f32 {
  return (1 - dated.evened) * dot(dated.season, lags) * clamp(12 * north, -1, 1);
}

// How far something is from lying at a spot that lies there while the lamp stands low: more than 0 where it does. `number`:
// that of the place, from 0 to 1. A world with old ice on it is colder, so snow comes sooner and goes later, and a sea freezes
// that never does so now. `colder` tells by how much, with the most ice on that world.
fn lies_by(number: f32, stood: f32, colder: f32, dated: Dated) -> f32 {
  return 2 * number - 1 + colder * dated.ice - stood;
}
const SNOW_COLDER = 0.25;
const ICE_COLDER = 0.35;

// How much of a spot that covers. `ragged`: from -1 to 1, what breaks its edge up. Where rounds pass too fast to be followed,
// a place is as white as the share of its round in which it is covered. The lamp goes up and down as a wave, so that share
// follows from how high it can stand.
fn covers(by: f32, ragged: f32, much: f32, dated: Dated) -> f32 {
  let now = smoothstep(-EDGE, EDGE, by + much * (1 - dated.evened) * ragged);
  if dated.evened <= 0 { return now; }
  let share = by / max(length(dated.season), 0.001);
  return mix(now, 0.5 + asin(clamp(share, -1, 1)) / 3.1415927, dated.evened);
}
const EDGE = 0.025;
// Beyond this no raggedness reaches the edge, so nobody has to work it out.
fn is_at_edge(by: f32, much: f32) -> bool {
  return abs(by) < EDGE + 1.3 * much;
}
const SNOW_RAGGED = 0.055;
const ICE_RAGGED = 0.10;

// What breaks up an edge, from -1 to 1: hills of 200 km on a body like a small planet, down to those of a few. `own`: the
// place on a ball of radius 1, along its own axes, and `pixel`: how large a pixel is there.
fn ragged_at(own: vec3f, pixel: f32) -> f32 {
  return hills_on_hills(33 * own, 33 * pixel, 3, 0.55).w;
}

// How much snow lies at a place on land by its number, from 0 to 1, and how much of its water is ice.
fn snow_on_land(number: f32, own: vec3f, pixel: f32, dated: Dated) -> f32 {
  let by = lies_by(number, lamp_stood(dated, SNOW_LAGS, own.z), SNOW_COLDER, dated);
  var ragged = 0.0;
  if is_at_edge(by, SNOW_RAGGED) { ragged = ragged_at(own, pixel); }
  return covers(by, ragged, SNOW_RAGGED, dated);
}
fn ice_on_water(number: f32, own: vec3f, pixel: f32, dated: Dated) -> f32 {
  let by = lies_by(number, lamp_stood(dated, ICE_LAGS, own.z), ICE_COLDER, dated);
  var ragged = 0.0;
  if is_at_edge(by, ICE_RAGGED) { ragged = ragged_at(own.yzx + 3.1, pixel); }
  return covers(by, ragged, ICE_RAGGED, dated);
}

// The colours of the two.
const WHITE_SNOW = vec3f(0.80, 0.855, 0.91);
const WHITE_ICE = vec3f(0.74, 0.82, 0.88);

// Where only some of the water is ice, floes lie on it with dark water between them. This says how much of a spot lies on
// one. `much`: how much of the water there is ice, from 0 to 1. `floe`: the cell that the spot lies in, as `mud` gives it.
// `fine`: how wide a pixel is, in cells.
fn on_floe(much: f32, floe: vec4f, fine: f32) -> f32 {
  let gap = 0.30 * (1 - much);
  let apart = smoothstep(gap - 0.03, gap + 0.05, floe.x) * smoothstep(-0.12, 0.12, 1.25 * much - floe.z);
  return mix(much, apart, 0.85 * smoothstep(0.30, 0.10, fine) * (1 - smoothstep(0.8, 1, much)));
}

// The colour of land by the season, from the one that it has at its greenest. What withers turns to straw: a dry stem is as
// yellow as the leaf was green, and a little lighter. `number`: that of the place, from 0 to 1.
fn by_season(colour: vec3f, number: f32, dated: Dated) -> vec3f {
  let loses = (255 * number - 128) / 127;
  let stood = (1 - dated.evened) * dot(dated.season, LEAF_LAGS);
  let far = abs(loses) * saturate(0.5 - sign(loses) * stood / 0.72);
  return mix(colour, greyness(colour) * exp(0.87 * far) * vec3f(1.36, 0.905, 0.628), far);
}

// The colour of land in a cold age. Where snow lies for months then, woods and meadows give way to moss, dry grass and bare
// earth. Rain gets scarce too, so land with grass and few trees dries out in the warm belts as well. `number`: the one that
// tells of snow there, from 0 to 1.
fn thinned(colour: vec3f, number: f32, dated: Dated) -> vec3f {
  if dated.ice <= 0 { return colour; }
  let cold = smoothstep(-0.42, -0.18, 2 * number - 1 + SNOW_COLDER * dated.ice);
  let has_grass = smoothstep(0.66, 0.95, colour.r / max(colour.g, 0.01)) * smoothstep(0.16, 0.1, greyness(colour));
  return mix(colour, steppe(colour), 0.8 * max(cold, 0.6 * has_grass) * smoothstep(0, 0.6, dated.ice));
}
fn steppe(colour: vec3f) -> vec3f {
  return vec3f(1.22, 1.0, 0.62) * (0.055 + 0.55 * greyness(colour));
}

// Land with snow on it. Woods stand out of it and stay dark, and what is white already stays as it is.
fn snowed(colour: vec3f, much: f32) -> vec3f {
  let grey = greyness(colour);
  let wood = 0.55 * colour + vec3f(0.150, 0.170, 0.198);
  let snow = mix(wood, max(colour, WHITE_SNOW), smoothstep(0.025, 0.09, grey));
  return mix(colour, mix(snow, colour, smoothstep(0.5, 0.75, grey)), 0.95 * much);
}

// How deep the sea is where the picture has it, in metres, out of the number of a place, from 0 to 1. A lake, a river and a
// place that tells of lamps do not say how deep they are, and count as the deepest.
fn depth_of_water(number: f32) -> f32 {
  if !tells_depth(number) { return DEEPEST; }
  return DEEPEST * saturate(((128 - 255 * number) / 127 - FOOT) / (1 - FOOT));
}
fn tells_depth(number: f32) -> bool {
  return 128 - 255 * number > 0.11 * 127;
}
const DEEPEST = 160.0;
const FOOT = 0.16;

// Whether the numbers of a place say what its water is like, from 0 to 1. Those of a light old look do not: they tell of
// lamps everywhere, and of no shore.
fn tells_water(number: f32) -> f32 {
  return 1 - smoothstep(0.5045, 0.5205, number);
}

// Whether it is a lake or a river. The number says of those that they are water, and not how deep.
fn is_inland(number: f32) -> f32 {
  return smoothstep(0.46, 0.49, number);
}

// How deep it is at the date. What is told as the deepest does not fall with the sea: a lake, or a basin below its own pass.
fn depth_at_date(told: f32, dated: Dated) -> f32 {
  return select(max(0, told + min(dated.sea, 0)), told, told > STAYS);
}
const STAYS = 150.0;

// How much of its floor is seen through water, as a share of what white sand throws back where no water lies on it. `number`:
// that of the place, from 0 to 1, and `told`: how deep it is where the picture has the sea. Where the sea has fallen, there is
// less water over the floor, and it is as clear as before. A floor that was not seen lay under 70 m at least, or under mud.
fn floor_seen(number: f32, told: f32, dated: Dated) -> f32 {
  let root = max(0, (255 * number - 128) / 127);
  let now = root * root;
  if dated.sea >= 0 || told > STAYS || told <= 0 { return now; }
  return pow(max(now, exp(-CLEAR * max(told, 70))), depth_at_date(told, dated) / told);
}
// Of the light that comes back from a floor this much is lost for each metre of the clearest water.
const CLEAR = 0.14;

// The light that such a floor throws back through the water, for red, green and blue. On its way down and up again it loses
// the red first.
fn floor_shows(share: f32) -> vec3f {
  if share < 0.0005 { return vec3f(0); }
  return vec3f(0.30, 0.30, 0.24) * pow(vec3f(share), vec3f(5, 1, 0.643));
}

// Water with mud in it, out of the same number of a place. A little of it makes water green, and where it is thick the water
// has the colour of earth and nothing of its own blue is left.
fn muddied(water: vec3f, number: f32) -> vec3f {
  let root = saturate((128 - 255 * number) / 127);
  if root < 0.03 { return water; }
  let share = root * root;
  return water * (1 - share) + vec3f(0.128, 0.100, 0.055) * pow(vec3f(share), vec3f(1.7, 1, 1.2));
}

// How pale a wash of water is over a shallow floor, from 0 to 1. A map tells a shelf of the sea apart from the deep, so this
// goes much deeper than light does.
fn shoal(depth: f32) -> f32 {
  return exp(-0.02 * depth);
}

// The light of the lamps of a place by night. `number`: that of the place, from 0 to 1. It tells the fourth root of the light.
// `rise`: the sine of how high the brightest lamp in the sky stands there. `by_day`: how many of them are lit by day as well.
// `look`: how many times as bright as they are lamps look, as `lamps_look` in `eye.wgsl` says it.
// While only few are lit, those are in the largest towns.
fn lamps_by_night(number: f32, rise: f32, by_day: f32, look: f32, dated: Dated) -> vec3f {
  let few = 0.75 * (1 - dated.lit);
  let told = (255 * number - 128) / 127;
  // A tile comes back a little uneven once it was folded, so the faintest numbers tell of no lamp.
  let half_way = smoothstep(0.04, 0.12, told) * saturate((told - few) / (1 - few));
  let root = half_way * half_way;
  // From afar the light of a town runs over, and is nearly white. Close to it only its streets shine, in their own colour,
  // and they stay apart from what lies between them.
  let afar = look / MOST_OF_LAMPS;
  // Keep dim outskirts distinct from the bright cores of towns when a whole city is
  // only a few pixels across. Keep the street light at its own exposure close by.
  let far = smoothstep(0.25, 0.85, afar);
  let light = mix(0.36, 0.76, far) * look * pow(root, 1.1 + 2.7 * (1 - afar) * (1 - afar) + 0.25 * far);
  let white = mix(root, smoothstep(0.08, 0.65, root), far) * smoothstep(0.2, 0.55, afar);
  let shine = lamps_shine(rise, by_day) * lamps_give(dated.lit);
  let amber = mix(vec3f(1, 0.50, 0.18), vec3f(1, 0.43, 0.10), far);
  return shine * light * mix(amber, vec3f(1, 0.80, 0.55), white);
}

// How many of the lamps of a place are lit where the brightest lamp in the sky stands so high: none by day, and all by night.
fn lamps_shine(rise: f32, by_day: f32) -> f32 {
  return max(1 - smoothstep(-0.12, 0.03, rise), by_day);
}
